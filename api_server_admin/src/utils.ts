import { logger, sLogger } from "@/core/logger";
import knex from "@/utils/knex";
import { md5 } from "js-md5"; // md5
import { getToken } from "@/plugins/token";
import captcha from "svg-captcha";
import oss from "@/utils/oss";
export default {
  knex,
  logger,
  sLogger,
  md5,
  getToken,
  captcha,
  oss,
};
