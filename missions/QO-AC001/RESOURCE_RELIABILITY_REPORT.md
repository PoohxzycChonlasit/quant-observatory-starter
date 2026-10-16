# QO-AC001 Resource and Reliability Report

## Bounded data and compute

| Resource | Bound or observed state | Evidence / limit |
|---|---|---|
| Public market catalog | 30 daily partitions; 8,640 BTCUSDT 5m candles; 30/30 days complete. | `DATA_CATALOG_REPORT.md`; catalog digest `a35a007b016bea8829a52cce5e52f8392e8701a8571a6af0a76f36f651aebc28`; normalized rows digest `ec158529eb32c2a5ccfdee59760ed90ddc9095a80bdc1cf4fe5d15e032e4c8b0`. |
| Research Lab inputs | Maximum 8,640 validated candles per run. | `docs/contracts/RESEARCH_LAB_V1.md`; deterministic bounded run and 25-or-fewer sensitivity calculations. |
| Research Lab store/backup | Fixed local store with per-run, total-store and backup request bounds; full bundle validates before restore. | `docs/contracts/RESEARCH_LAB_BACKUP_V1.md`; `tests/research-lab.test.mjs`. |
| Markdown run report | 8 MiB maximum serialized response; no market candle files embedded. | `GET /api/research-lab/report`; serializer contains run evidence, exact per-day provenance and all simulated fills. |
| Local runner | Foreground-only, loopback-bound, fixed output, explicit readiness/build identity, guarded lock lifecycle. | `scripts/qo-local.mjs`; `tests/local-runner-contract.test.mjs`; M6/M9 runtime evidence in the release report. |
| Browser polling/background work | No persistent daemon or scheduled task created by the campaign. | Campaign process record; browser visual checks remain policy-denied. |

## Test and build measurements

Record exact M9 command results and wall times below. These are local command observations, not CPU/RAM telemetry. No authorized engine source provides CPU/RAM metrics, so those values remain **UNKNOWN / NOT MEASURED**.

| Check | Result | Wall time / resource measurement |
|---|---|---|
| `npm test` | PASS — 178 passed, 0 failed, 1 skipped (Windows symlink fixture unavailable). | Node reported 7.861 s; command wrapper observed 8.8 s. No peak RAM/CPU sampler was attached. |
| `npm run lint` | PASS, exit 0. | 10.2 s observed by the command wrapper; no peak RAM/CPU sampler was attached. |
| `npm run typecheck` | PASS, exit 0. | 4.1 s observed by the command wrapper; no peak RAM/CPU sampler was attached. |
| `py -3 scripts/validate_starter.py` | PASS, exit 0. | 3.9 s observed by the command wrapper. |
| `py -3 -m unittest discover -s tests -v` | PASS, 39 tests, exit 0. | Python reported 14.507 s; command wrapper observed 15.4 s. No peak RAM/CPU sampler was attached. |
| `npm run build` in isolated checkout | PASS. | Wrapper observed 15.8 s. Build ID `8dc90261-4e07-43a4-866e-16747f4ecbd3`, source `e151c9b4e4719d1bdd1988ac438064389f417c3a`, clean source state. TypeScript build phase reported 4.7 s; no peak RAM/CPU sampler was attached. |
| Production startup / report / restore / shutdown | PASS on isolated loopback port 3101. | Readiness in 596 ms; report 95,852 bytes; backup 188,095 bytes; malformed/missing report IDs 400/404; same-origin restore 200; mismatched-origin restore 403; final lock absent and port free. No peak RAM/CPU sampler was attached. |

Elapsed values for Node/Python suites are emitted by their test runners; wrapper values are approximate wall times on this host. No performance or throughput claim is inferred from them.

## Reliability limits

- The root workspace's port 3003 remains occupied by a pre-existing loopback Next process. The legacy runner lock is present with no port field; PID 32948 has child PID 17300 bound to 127.0.0.1:3003. The root build ID `adde6cf0-938e-4736-a0e9-f117fc0468d8` and `.next-qo-full-web` were left untouched; M9 built only in the isolated checkout.
- M6 verified isolated foreground startup/readiness, backup GET, same-origin restore, cross-origin rejection, shutdown, lock removal and port release at revision `8fa51f6`. M9 repeats production checks against the M8 report-export code.
- The first M9 isolated probe found Windows `core.autocrlf=true` had changed line endings in the pinned catalog and 30 normalized partitions. The data adapter rejected the altered catalog digest. Scoped `.gitattributes` `-text` rules were added; all 31 files then matched the admitted main checkout byte-for-byte, and the source and production smoke passed.
- Directory validation followed by path-based file operations is not atomic against a concurrent local replacement. Runner status does not treat PID presence as process identity. No unknown process is terminated.
- On this Windows account, the Research Lab symlink test remains skipped because the temporary test directory cannot create a symlink. The M7 junction-redirection test did pass.
- The known Futures Git metadata/index race is recorded in prior campaign evidence and was not exercised by this Observatory-local release check.
