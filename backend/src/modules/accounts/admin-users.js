import { z } from "zod";

const id = z.uuid();
// Identity used by the legacy development-only demo seed.
export const managedAccountFilter =
  "NOT (lower(email)='cliente@wisen.local' AND name='Cliente Demonstração')";

export const adminUserAction = z.object({
  action: z.literal("user"),
  id,
  active: z.boolean().optional(),
  generationLimit: z.number().int().min(1).max(10000).optional(),
  role: z.literal("admin").optional(),
});

export function adminUsersController(app, admin, pool, config) {
  app.get("/api/admin/users", admin, async () => ({
    items: (
      await pool.query(
        `SELECT id,name,email,role,active,email_verified_at,generation_limit,created_at,
                avatar_data_url IS NOT NULL AS has_avatar
         FROM users WHERE ${managedAccountFilter} ORDER BY created_at DESC,id DESC`,
      )
    ).rows,
    defaultGenerationLimit: config.AI_DAILY_USER_LIMIT,
  }));

  app.get("/api/admin/users/audit", admin, async () => ({
    items: (
      await pool.query(
        `SELECT a.id,a.target_id,a.created_at,
                CASE WHEN a.action='user-name' THEN jsonb_build_object('name',a.before_data->'name')
                     ELSE jsonb_build_object('role',a.before_data->'role','active',a.before_data->'active',
                                             'generation_limit',a.before_data->'generation_limit') END AS before_data,
                CASE WHEN a.action='user-name' THEN jsonb_build_object('name',a.after_data->'name')
                     ELSE jsonb_build_object('role',a.after_data->'role','active',a.after_data->'active',
                                             'generationLimit',a.after_data->'generationLimit') END AS after_data
         FROM admin_audit a
         LEFT JOIN users u ON u.id=a.target_id
         WHERE a.action IN ('user','user-name') AND (u.id IS NULL OR (${managedAccountFilter}))
         ORDER BY a.created_at DESC,a.id DESC`,
      )
    ).rows,
  }));

  app.get(
    "/api/admin/users/:id/avatar",
    { ...admin, schema: { params: z.object({ id }) } },
    async (req, reply) => {
      reply.header("Cache-Control", "no-store");
      const { rows } = await pool.query(
        `SELECT avatar_data_url FROM users WHERE id=$1 AND ${managedAccountFilter}`,
        [req.params.id],
      );
      const avatar = rows[0]?.avatar_data_url?.match(
        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/,
      );
      if (!avatar) return reply.code(404).send({ message: "Foto de perfil não encontrada" });
      const [, contentType, base64] = avatar;
      return reply.type(contentType).send(Buffer.from(base64, "base64"));
    },
  );
}

// Called inside the administrative transaction holding ADMIN_ACTION_LOCK.
export async function updateAdminUser(client, actorId, changes) {
  const actor = await client.query("SELECT 1 FROM users WHERE id=$1 AND role='admin' AND active", [
    actorId,
  ]);
  if (!actor.rowCount)
    throw Object.assign(new Error("Acesso administrativo necessário"), { statusCode: 403 });

  const { id: userId, active, generationLimit, role } = changes;
  const {
    rows: [before],
  } = await client.query(
    `SELECT role,active,generation_limit FROM users WHERE id=$1 AND ${managedAccountFilter} FOR UPDATE`,
    [userId],
  );
  if (!before) throw Object.assign(new Error("Conta não encontrada"), { statusCode: 404 });
  if (userId.toLowerCase() === actorId && active === false)
    throw Object.assign(new Error("Não desative a própria conta"), { statusCode: 409 });

  const after = {
    role: role ?? before.role,
    active: active ?? before.active,
    generationLimit: generationLimit ?? before.generation_limit,
  };
  if (
    after.role === before.role &&
    after.active === before.active &&
    after.generationLimit === before.generation_limit
  )
    return;

  await client.query(
    "UPDATE users SET active=$2,generation_limit=$3,role=$4,updated_at=now() WHERE id=$1",
    [userId, after.active, after.generationLimit, after.role],
  );
  if (!after.active) await client.query("DELETE FROM auth_sessions WHERE user_id=$1", [userId]);
  await client.query(
    "INSERT INTO admin_audit(actor_id,action,target_id,before_data,after_data) VALUES($1,'user',$2,$3,$4)",
    [actorId, userId, before, after],
  );
}
