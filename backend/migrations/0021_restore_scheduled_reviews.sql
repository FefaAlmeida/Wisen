INSERT INTO reviews(user_id,concept_id,due_at,format,question,question_id)
SELECT uc.user_id,uc.concept_id,uc.next_review,'recognition',
       jsonb_build_object('prompt',q.prompt,'options',q.options),q.id
FROM user_concepts uc
CROSS JOIN LATERAL (
  SELECT id,prompt,options FROM question_bank
  WHERE concept_id=uc.concept_id AND prompt NOT LIKE '[Demonstração]%'
  ORDER BY created_at,id LIMIT 1
) q
WHERE uc.next_review IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM reviews r
    WHERE r.user_id=uc.user_id AND r.concept_id=uc.concept_id AND r.completed_at IS NULL
  )
ON CONFLICT(user_id,concept_id) WHERE completed_at IS NULL DO NOTHING;
