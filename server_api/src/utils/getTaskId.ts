export default (codeName: string = "cgt") => {
  const now = new Date();
  const pad = (n: number, len = 2) => String(n).padStart(len, "0");
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const randPart = Math.random().toString(36).slice(2, 7);
  const taskICode = `${codeName}-${datePart}-${randPart}`;
  return taskICode;
};
