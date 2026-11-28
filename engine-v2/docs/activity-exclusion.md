# Activity exclusion

Database triggers prevent an active training job (including future spirit development jobs in the same table) and a running world battle from coexisting. Both transitions lock the character row, matching the service lock order. The reciprocal guard is a conservative consistency choice pending legacy parity review. Expired jobs must be finalized by the future activity service before starting another activity. Existing inconsistent rows are not repaired automatically. Dedicated concurrency tests, spirit/training services, and frontend integration remain pending.
