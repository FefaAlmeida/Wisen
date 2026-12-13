import { lookup } from "node:dns";
import { get } from "node:https";
import { BlockList } from "node:net";
import { rssFeedUrl } from "../../backend/src/modules/platform/source-url.js";

const nonPublic = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["168.63.129.16", 32],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
]) {
  nonPublic.addSubnet(network, prefix);
}

function lookupPublic(hostname, _options, callback) {
  // Resolve inside the connection's lookup so the validated address is the one used.
  lookup(hostname, { family: 4, all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.length || addresses.some(({ address }) => nonPublic.check(address)))
      return callback(new Error("O endereço do feed precisa apontar para uma rede pública."));
    const [{ address, family }] = addresses;
    callback(null, address, family);
  });
}

export function requestPublicFeed(value, signal) {
  const url = rssFeedUrl(value);
  if (!url) throw new Error("Use uma URL HTTPS pública para o feed.");
  return new Promise((resolve, reject) => {
    get(
      url,
      {
        agent: false,
        family: 4,
        lookup: lookupPublic,
        signal,
        headers: {
          "User-Agent": "Wisen/0.2 (projeto educacional; coleta automatica)",
          Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
        },
      },
      (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(response);
        } else {
          response.destroy();
          reject(new Error(`Fonte respondeu HTTP ${response.statusCode}`));
        }
      },
    ).once("error", reject);
  });
}
