import { BskyAgent } from "@atproto/api";
import { DEFAULT_PDS, PLC_URL } from "@core/config";

export const agent = new BskyAgent({
  service: DEFAULT_PDS,
  plcUrl: PLC_URL,
});
