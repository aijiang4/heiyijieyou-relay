import type { AxiosResponse } from "axios";
import { createRequest } from "./signer";
import { logger } from "@/core/logger";
import error from "@/utils/error";

const vlocApi = createRequest({
  service: "BusinessSecurity",
  host: "riskcontrol.volcengineapi.com",
  version: "2022-04-13",
  url: "riskcontrol.volcengineapi.com",
});
export default async function (params: { idcardName: string; idcardNo: string }) {
  try {
    const res = await vlocApi("ElementVerify", {
      AppId: 1021982,
      Service: "idcard_two_element_verify",
      Parameters: JSON.stringify({ idcard_no: params.idcardNo, idcard_name: params.idcardName, operate_time: Math.floor(Date.now() / 1000) }),
    });
    const resData = res.data;
    if (resData && resData.Result.Code == 0 && resData.Result.Data?.Status == 10001) return "success";
    else return "fail";
  } catch (e) {
    logger.http.error(["实名认证失败"], error(e)?.message);
    return "fail";
  }
}
