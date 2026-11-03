// ACT: 账号文本供应商模板。客户端安装后按此配置注册文本模型，token 由账号服务签发。
export default {
  "id": "Toonflow",
  "label": "何以解忧",
  "version": "2.0.10",
  "apiUrl": "__API_URL__",
  "protocol": "openai-completions",
  "token": "__TOKEN__",
  // ACT: 上游文本模型不接收视频内容块，客户端据此把画布视频降级成文字，不再发 video_url。
  "videoInput": false,
  "models": "__MODELS__",
};
