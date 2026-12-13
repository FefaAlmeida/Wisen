import { isIP } from "node:net";

export function rssFeedUrl(value) {
  const url = URL.parse(value);
  if (
    url?.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    isIP(url.hostname) ||
    !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(url.hostname)
  )
    return null;
  url.hash = "";
  return url;
}
