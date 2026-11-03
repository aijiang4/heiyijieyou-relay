interface ReferenceItem {
  type: "image" | "audio" | "video";
  sourceType: string;
  base64: string;
}

export function transformVideoCompatBody(body: {
  model: string;
  prompt: string;
  duration?: number;
  size?: string;
  resolution?: string;
  images?: string[];
  metadata: Record<string, any>;
  [key: string]: any;
}) {
  const { model, prompt, duration, resolution = null, size, images = [], metadata } = body;
  const lastBody = {
    model: model,
    prompt: prompt,
    duration: duration,
    resolution: resolution ?? metadata?.resolution ?? null,
    images: images,
    metadata: {},
  };
  const uppserName = model.toLowerCase();

  if (uppserName.includes("wan")) {
    const wanSizeMap: Record<string, string> = {
      "832*480": "480P",
      "480*832": "480P",
      "1280*720": "720P",
      "720*1280": "720P",
      "1920*1080": "1080P",
      "1080*1920": "1080P",
    };

    lastBody.resolution = wanSizeMap[size!];
    lastBody.metadata = metadata;
    lastBody.model = "wan2.6"
  } else if (uppserName.includes("doubao") || uppserName.includes("seedance")) {
    const { image_roles, references } = metadata;
    if (image_roles && Array.isArray(image_roles) && image_roles.length) {
      lastBody.metadata = {
        ...metadata,
        references: [],
      };
      let index = 0;
      for (const item of image_roles) {
        (lastBody.metadata as any).references.push({
          type: "image_url",
          image_url: {
            url: images[index],
          },
          role: item,
        });
        index++;
      }
    }
  } else if (uppserName.includes("vidu")) {
    lastBody.metadata = metadata;
  } else {
    throw new Error("不支持的模型");
  }
  return lastBody;
}
