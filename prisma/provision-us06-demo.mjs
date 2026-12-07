// Preserve the operator command; provisioning logic belongs to US-06.
import { pathToFileURL } from "node:url";
import { runCli } from "../app/satgas-ppks/us-06/provision-demo.mjs";
export * from "../app/satgas-ppks/us-06/provision-demo.mjs";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
