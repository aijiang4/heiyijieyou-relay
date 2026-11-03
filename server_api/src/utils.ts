import "@/utils/time";
import { logger, sLogger } from "@/core/logger";
import knex from "@/utils/knex";
import { md5 } from "js-md5";
import hash from "@/utils/hash";
import { getToken } from "@/plugins/token";
import redis from "@/utils/redis";
import pay from "@/utils/pay";
//MQ
import task from "@/utils/mq/task/index";
import syncImage from "@/utils/mq/syncImage/index";
import audio from "@/utils/mq/audio/index";
import * as callBack from "@/utils/mq/callback";
import vm from "@/utils/vm";
import * as fuseSuppiler from "@/utils/fuseSuppiler";
// import "@/utils/billingPrice";

import * as zilb from "@/utils/zilb";
import { v4 as uuid } from "uuid";

import * as priceProcess from "@/utils/priceProcess";

import getTaskId from "./utils/getTaskId";
import error from "@/utils/error";
import { deepGet } from "./utils/priceProcess/config";
import vlocenApi from "@/utils/volcengine/index";
export default {
  knex,
  logger,
  sLogger,
  md5,
  hash,
  getToken,
  redis,
  pay,
  mq: {
    task,
    // 兼容旧调用：内部转发到统一队列，并携带 callbackType
    video: (tasksId: string | number, taskData: Buffer<ArrayBufferLike>, priority = 0) => task(tasksId, taskData, "videoCallBack", priority),
    image: (tasksId: string | number, taskData: Buffer<ArrayBufferLike>, priority = 0) => task(tasksId, taskData, "imageCallBack", priority),
    syncImage,
    audio,
  },
  callBack,
  fuseSuppiler,
  vm,
  zilb,
  uuid,
  priceProcess,
  getTaskId,
  error,
  deepGet,
  vlocenApi,
};
