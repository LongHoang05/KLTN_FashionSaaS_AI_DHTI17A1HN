"""Phase 0 skeleton for FASHN VTON v1.5 worker (owner: Nguyễn Đức Linh).

Implementation targets (Week 3):
- Blocking pop from Redis list `vton:jobs` (`BRPOP`) with `concurrency = 1`.
- Auto-select `bfloat16` on Ampere+ (compute capability >= 8.0), fallback `float32` on Turing/T4.
- Enforce hard timeout (`VTON_TIMEOUT_SECONDS = 90`), always call `torch.cuda.empty_cache()`,
  and signal quota refund + AR fallback on OOM / timeout / failure.
"""

from __future__ import annotations

import os

VTON_QUEUE_KEY = "vton:jobs"
VTON_CONCURRENCY = int(os.getenv("VTON_CONCURRENCY", "1"))
VTON_TIMEOUT_SECONDS = int(os.getenv("VTON_TIMEOUT_SECONDS", "90"))


def select_torch_dtype_name(compute_capability_major: int | None) -> str:
    """Return 'bfloat16' on Ampere+ (>= 8), otherwise 'float32' (e.g. T4/Turing sm_75)."""
    if compute_capability_major is not None and compute_capability_major >= 8:
        return "bfloat16"
    return "float32"


if __name__ == "__main__":
    raise SystemExit(
        "Phase 0 skeleton only — implement FASHN VTON v1.5 BRPOP loop in Sprint Week 3."
    )
