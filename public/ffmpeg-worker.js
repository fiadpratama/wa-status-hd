let ffmpeg;

const load = async ({ coreURL, wasmURL, workerURL }) => {
  const first = !ffmpeg;
  const mod = await import(coreURL);
  const createFFmpegCore = mod.default;
  if (!createFFmpegCore) {
    throw new Error("failed to import ffmpeg-core.js");
  }
  const resolvedWasmURL = wasmURL || coreURL.replace(/\.js$/g, ".wasm");
  const resolvedWorkerURL =
    workerURL || coreURL.replace(/\.js$/g, ".worker.js");
  ffmpeg = await createFFmpegCore({
    mainScriptUrlOrBlob: `${coreURL}#${btoa(
      JSON.stringify({
        wasmURL: resolvedWasmURL,
        workerURL: resolvedWorkerURL,
      })
    )}`,
  });
  ffmpeg.setLogger((data) => self.postMessage({ type: "LOG", data }));
  ffmpeg.setProgress((data) => self.postMessage({ type: "PROGRESS", data }));
  return first;
};

const exec = ({ args, timeout = -1 }) => {
  ffmpeg.setTimeout(timeout);
  ffmpeg.exec(...args);
  const ret = ffmpeg.ret;
  ffmpeg.reset();
  return ret;
};

const writeFile = ({ path, data }) => {
  ffmpeg.FS.writeFile(path, data);
  return true;
};

const readFile = ({ path, encoding }) =>
  ffmpeg.FS.readFile(path, { encoding });

const deleteFile = ({ path }) => {
  ffmpeg.FS.unlink(path);
  return true;
};

const createDir = ({ path }) => {
  ffmpeg.FS.mkdir(path);
  return true;
};

const deleteDir = ({ path }) => {
  ffmpeg.FS.rmdir(path);
  return true;
};

const mount = ({ fsType, options, mountPoint }) => {
  const fs = ffmpeg.FS.filesystems && ffmpeg.FS.filesystems[fsType];
  if (!fs) {
    return false;
  }
  ffmpeg.FS.mount(fs, options, mountPoint);
  return true;
};

const unmount = ({ mountPoint }) => {
  ffmpeg.FS.unmount(mountPoint);
  return true;
};

self.onmessage = async ({ data: { id, type, data: payload } }) => {
  const transfer = [];
  let result;
  try {
    if (type !== "LOAD" && !ffmpeg) {
      throw new Error("ffmpeg is not loaded");
    }
    switch (type) {
      case "LOAD":
        result = await load(payload);
        break;
      case "EXEC":
        result = exec(payload);
        break;
      case "WRITE_FILE":
        result = writeFile(payload);
        break;
      case "READ_FILE":
        result = readFile(payload);
        break;
      case "DELETE_FILE":
        result = deleteFile(payload);
        break;
      case "CREATE_DIR":
        result = createDir(payload);
        break;
      case "DELETE_DIR":
        result = deleteDir(payload);
        break;
      case "MOUNT":
        result = mount(payload);
        break;
      case "UNMOUNT":
        result = unmount(payload);
        break;
      default:
        throw new Error(`unknown message type: ${type}`);
    }
  } catch (error) {
    self.postMessage({
      id,
      type: "ERROR",
      data: error instanceof Error ? error.message : String(error),
    });
    return;
  }
  if (result instanceof Uint8Array) {
    transfer.push(result.buffer);
  }
  self.postMessage({ id, type, data: result }, transfer);
};
