import axiosRetry from "axios-retry";
import { logger } from "@/core/logger";
import axios from "axios";
import os from "os";
const instanceId = os.hostname();

function http({ b2tId, baseUrl, data, success, error, upload, image }: Record<string, string>) {
  const http = axios.create({
    headers: {
      authorization: "23618763851A491C99C4E639741DABC0",
    },
    baseURL: baseUrl,
    timeout: 0,
    proxy: false, // 禁用代理
  });
  axiosRetry(http, {
    retries: 10,
    retryCondition: (error) => (error.response && error.response.status === 502) || error.code === "ECONNABORTED",
  });
  return {
    async getData() {
      const { data: resData } = await http.post(data, { b2tId, instanceId });
      return resData as {
        data: string;
      };
    },
    async taskDone(data: any) {
      const { data: resData } = await http.post(success, { b2tId, instanceId, data });
      return resData;
    },
    async taskError(message: string, err: Error, otherInfo?: any) {
      const data = {
        message,
        error: {
          name: err.name,
          message: err.message,
          stack: err.stack,
        },
        otherInfo: otherInfo ?? {},
      };
      try {
        await http.post(error, { b2tId, instanceId, info: data });
      } catch (error) {
        const info = { name: err.name, message: err.message, stack: err.stack };
        logger.http.fatal([`实例ID:${instanceId}`, `b2tId:${b2tId}`, "上报报错失败"], info);
      }
      logger.http.fatal([`实例ID:${instanceId}`, `b2tId:${b2tId}`, message], data);
    },
    async getImage(filePath: string) {
      const { data } = await http.post(image, { filePath });
      return data.data;
    },
  };
}
export default http;
