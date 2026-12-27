// The integration tests bundle the same Worker as Wrangler. Let workerd
// supply native modules, including zlib for the invitation PNG checksum.
export const workerBuild={
  bundle:true,write:false,format:"esm",platform:"neutral",
  external:["cloudflare:workers","node:zlib"]
};
export const workerRuntime={
  compatibilityDate:"2025-10-01",
  compatibilityFlags:["nodejs_compat","nodejs_compat_do_not_populate_process_env"],
  durableObjects:{ROOMS:"Room"}
};
