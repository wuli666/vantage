import { demoScanJobs } from "@/lib/boss/scan";

demoScanJobs()
  .then((result) => {
    console.log(JSON.stringify(result));
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
