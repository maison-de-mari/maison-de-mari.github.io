/// <reference lib="webworker" />
import { relief, type ReliefJob } from "./plaster-map";

/** отдельный поток: считает карту барельефа, пока страница спокойно прокручивается */
self.onmessage = (e: MessageEvent<ReliefJob & { id: number }>) => {
  const { id, ...job } = e.data;
  const { data, depth } = relief(job);
  (self as unknown as Worker).postMessage({ id, data, depth }, [data.buffer]);
};
