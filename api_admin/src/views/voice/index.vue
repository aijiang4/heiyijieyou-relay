<template>
  <div class="voice-page">
    <t-card title="音色筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input v-model="filters.name" clearable placeholder="请输入音色名称" label="音色名称" />
        <t-select v-model="filters.provider" clearable placeholder="请选择供应商" label="供应商">
          <t-option v-for="item in providerOptions" :key="item.value" :label="item.label" :value="item.value" />
        </t-select>
        <t-select v-model="filters.source" clearable placeholder="请选择来源" label="来源">
          <t-option v-for="item in sourceOptions" :key="item.value" :label="item.label" :value="item.value" />
        </t-select>
        <t-select v-model="filters.state" clearable placeholder="请选择状态" label="状态">
          <t-option v-for="item in stateOptions" :key="item.value" :label="item.label" :value="item.value" />
        </t-select>
      </div>
      <div class="filter-actions">
        <t-button theme="primary" @click="handleSearch">查询</t-button>
        <t-button variant="outline" @click="handleReset">重置</t-button>
      </div>
    </t-card>

    <t-card :bordered="false" class="table-card">
      <template #title>
        <div class="table-header">
          <div>
            <div class="table-title">音色列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openAddDialog">新增音色</t-button>
        </div>
      </template>

      <t-table row-key="id" :data="voices" :columns="columns" :loading="listLoading" :pagination="pagination"
        :hover="true" table-layout="fixed" :row-class-name="({ row }) => (row.state !== 1 ? 'row-disabled' : '')"
        @page-change="onPageChange">
        <template #state="{ row }">
          <t-tag :theme="row.state === 1 ? 'success' : 'warning'" variant="light-outline">
            {{ row.state === 1 ? "启用" : "已删除" }}
          </t-tag>
        </template>
        <template #previewAudio="{ row }">
          <template v-if="row.previewAudio">
            <audio :src="row.previewAudio" controls style="height:30px;max-width:160px;" />
          </template>
          <template v-else>
            <span style="color:var(--td-text-color-placeholder)">无</span>
          </template>
        </template>
        <template #action="{ row }">
          <div class="row-actions">
            <t-button v-if="row.state === 1" theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
            <t-button v-else theme="success" variant="text" @click="handleRecover(row)">恢复</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <!-- 新增/编辑音色弹窗 -->
    <t-dialog v-model:visible="dialogVisible" :header="editMode === 'add' ? '新增音色' : '编辑音色'" width="520px"
      :close-on-overlay-click="false">
      <t-form ref="formRef" :data="formData" :rules="formRules" label-width="100px">
        <t-form-item label="音色名称" name="name">
          <t-input v-model="formData.name" placeholder="请输入音色名称" />
        </t-form-item>
        <t-form-item label="Voice ID" name="voiceId">
          <t-input v-model="formData.voiceId" placeholder="请输入 Voice ID" />
        </t-form-item>
        <t-form-item label="供应商" name="provider">
          <t-select v-model="formData.provider" placeholder="请选择供应商" clearable>
            <t-option v-for="item in providerOptions" :key="item.value" :label="item.label" :value="item.value" />
          </t-select>
        </t-form-item>
        <t-form-item label="来源" name="source">
          <t-select v-model="formData.source" placeholder="请选择来源" clearable>
            <t-option v-for="item in sourceOptions" :key="item.value" :label="item.label" :value="item.value" />
          </t-select>
        </t-form-item>
        <t-form-item label="试听文本" name="previewText">
          <t-input v-model="formData.previewText" placeholder="请输入试听文本" />
        </t-form-item>
        <t-form-item label="预览音频 URL" name="previewAudio">
          <t-input v-model="formData.previewAudio" placeholder="请输入预览音频 URL" />
        </t-form-item>
      </t-form>
      <template #footer>
        <t-button variant="outline" @click="dialogVisible = false">取消</t-button>
        <t-button theme="primary" :loading="submitLoading" @click="handleSubmit">确定</t-button>
      </template>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";

type Voice = {
  id: number;
  name: string;
  voiceId: string;
  provider: string;
  source: string;
  previewAudio: string | null;
  previewText: string | null;
  cloneRefUrl: string | null;
  userId: number | null;
  state: number;
  creationTime: number;
  updateTime: number;
};

const stateOptions = [
  { label: "启用", value: 1 },
  { label: "已删除", value: 0 },
];

const providerOptions = [
  { label: "MiniMax", value: "minimax" },
  { label: "其他", value: "other" },
];

const sourceOptions = [
  { label: "克隆", value: "clone" },
  { label: "设计", value: "design" },
  { label: "内置", value: "builtin" },
];

const voices = ref<Voice[]>([]);
const listLoading = ref(false);
const dialogVisible = ref(false);
const submitLoading = ref(false);
const editMode = ref<"add">("add");

const filters = reactive({ name: "", provider: "", source: "", state: undefined as number | undefined });
const appliedFilters = reactive({ name: "", provider: "", source: "", state: undefined as number | undefined });

const pagination = reactive<NonNullable<TableProps["pagination"]>>({
  current: 1,
  pageSize: 10,
  total: 0,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [10, 20, 50],
});

const columns: NonNullable<TableProps["columns"]> = [
  { colKey: "id", title: "ID", width: 80, align: "center" },
  { colKey: "name", title: "音色名称", minWidth: 160, ellipsis: true },
  { colKey: "voiceId", title: "Voice ID", minWidth: 200, ellipsis: true },
  { colKey: "provider", title: "供应商", width: 120, align: "center" },
  { colKey: "source", title: "来源", width: 100, align: "center" },
  { colKey: "previewText", title: "试听文本", minWidth: 180, ellipsis: true },
  { colKey: "previewAudio", title: "预览音频", width: 200, align: "center" },
  { colKey: "state", title: "状态", width: 100, align: "center" },
  { colKey: "creationTime", title: "创建时间", width: 170, align: "center" },
  { colKey: "action", title: "操作", width: 100, align: "center" },
];

const formData = reactive({
  name: "",
  voiceId: "",
  provider: "minimax",
  source: "clone",
  previewAudio: "",
  previewText: "",
});
const formRules = {
  name: [{ required: true, message: "音色名称不能为空", type: "error" }],
  voiceId: [{ required: true, message: "Voice ID 不能为空", type: "error" }],
};

function syncFilters() {
  appliedFilters.name = filters.name;
  appliedFilters.provider = filters.provider;
  appliedFilters.source = filters.source;
  appliedFilters.state = filters.state;
}

async function fetchList() {
  listLoading.value = true;
  try {
    const res: any = await request.post("/voice", {
      page: pagination.current,
      limit: pagination.pageSize,
      name: appliedFilters.name || undefined,
      provider: appliedFilters.provider || undefined,
      source: appliedFilters.source || undefined,
      state: appliedFilters.state,
    });
    voices.value = res?.data?.data ?? [];
    pagination.total = Number(res?.data?.total || 0);
  } catch {
    MessagePlugin.error("加载失败");
  } finally {
    listLoading.value = false;
  }
}

function handleSearch() {
  syncFilters();
  pagination.current = 1;
  fetchList();
}

function handleReset() {
  filters.name = "";
  filters.provider = "";
  filters.source = "";
  filters.state = undefined;
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = (pageInfo) => {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchList();
};

function openAddDialog() {
  editMode.value = "add";
  Object.assign(formData, { name: "", voiceId: "", provider: "minimax", source: "clone", previewAudio: "", previewText: "" });
  dialogVisible.value = true;
}

async function handleSubmit() {
  try {
    await (request as any).$refs?.formRef?.validate();
  } catch { return; }
  submitLoading.value = true;
  try {
    await request.post("/voice/add", {
      name: formData.name,
      voiceId: formData.voiceId,
      provider: formData.provider || "minimax",
      source: formData.source || "clone",
      previewAudio: formData.previewAudio || undefined,
      previewText: formData.previewText || undefined,
    });
    MessagePlugin.success("操作成功");
    dialogVisible.value = false;
    fetchList();
  } catch {
    MessagePlugin.error("操作失败");
  } finally {
    submitLoading.value = false;
  }
}

function handleDelete(row: Voice) {
  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除音色「${row.name}」吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async () => {
      await request.post("/voice/delete", { id: row.id });
      MessagePlugin.success("删除成功");
      dialog.hide();
      fetchList();
    },
    onClose: () => dialog.hide(),
  });
}

function handleRecover(row: Voice) {
  const dialog = DialogPlugin.confirm({
    header: "确认恢复",
    body: `确认恢复音色「${row.name}」吗？`,
    confirmBtn: { content: "恢复", theme: "success" },
    cancelBtn: "取消",
    onConfirm: async () => {
      await request.post("/voice/recover", { id: row.id });
      MessagePlugin.success("恢复成功");
      dialog.hide();
      fetchList();
    },
    onClose: () => dialog.hide(),
  });
}

onMounted(() => {
  syncFilters();
  fetchList();
});
</script>

<style lang="scss" scoped>
.voice-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;

  .filter-card, .table-card { border-radius: 12px; }

  .filter-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
  }

  .filter-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 16px;
  }

  .table-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;

    .table-title { font-size: 16px; font-weight: 600; color: var(--td-text-color-primary); }
    .table-subtitle { margin-top: 4px; font-size: 12px; color: var(--td-text-color-placeholder); }
  }

  .row-actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }
}

:global(.row-disabled) {
  td { color: var(--td-text-color-disabled) !important; background-color: var(--td-bg-color-page) !important; }
}

@media (max-width: 1000px) {
  .voice-page .filter-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
