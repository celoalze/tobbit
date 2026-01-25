import { BskyAgent } from "@atproto/api";
import { DEFAULT_PDS, PLC_URL, PUBLIC_PDS } from "@core/config";

export const agent = new BskyAgent({
  service: DEFAULT_PDS || PUBLIC_PDS,
  plcUrl: PLC_URL,
});
