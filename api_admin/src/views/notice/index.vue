<template>
  <div class="notice-page">
    <!-- 筛选 -->
    <t-card title="公告筛选" :bordered="false" class="filter-card">
      <div class="filter-grid">
        <t-input-number v-model="filters.id" style="width: 100%" theme="normal" :min="1" placeholder="请输入公告 ID" label="ID" />
        <t-input v-model="filters.content" clearable placeholder="请输入内容关键词" label="内容" />
        <t-select v-model="filters.enable" clearable placeholder="请选择启用状态" label="启用状态">
          <t-option :value="1" label="已启用" />
          <t-option :value="0" label="已禁用" />
        </t-select>
        <t-date-range-picker
          v-model="filters.createTimeRange"
          style="width: 100%"
          clearable
          enable-time-picker
          format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择创建时间范围"
        />
      </div>
      <div class="filter-actions">
        <t-button theme="primary" @click="handleSearch">查询</t-button>
        <t-button variant="outline" @click="handleReset">重置</t-button>
      </div>
    </t-card>

    <!-- 列表 -->
    <t-card :bordered="false" class="table-card">
      <template #title>
        <div class="table-header">
          <div>
            <div class="table-title">公告列表</div>
            <div class="table-subtitle">共 {{ pagination.total }} 条数据</div>
          </div>
          <t-button theme="primary" @click="openCreateDialog">新增公告</t-button>
        </div>
      </template>

      <t-table
        row-key="id"
        :data="notices"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange"
      >
        <template #content="{ row }">
          <div class="content-cell">
            <div class="content-text">{{ formatContentPreview(row.content) }}</div>
            <div class="content-length">{{ row.content.length }} 字符</div>
          </div>
        </template>

        <template #createTime="{ row }">
          {{ formatTimestamp(row.createTime) }}
        </template>

        <template #action="{ row }">
          <div class="row-actions">
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </div>
        </template>
      </t-table>
    </t-card>

    <!-- 新增 / 编辑弹窗 -->
    <t-dialog
      :visible="dialogVisible"
      :header="dialogMode === 'create' ? '新增公告' : '编辑公告'"
      width="1120px"
      confirm-btn="保存"
      cancel-btn="取消"
      :confirm-loading="submitLoading"
      @confirm="handleSubmit"
      @close="handleCloseDialog"
      @update:visible="handleDialogVisibleChange"
    >
      <t-form layout="vertical" class="notice-form">
        <t-form-item v-if="dialogMode === 'create'" label="是否启用">
          <div class="switch-field">
            <t-switch v-model="formData.enable" />
            <span class="switch-label">{{ formData.enable ? '已启用' : '未启用' }}</span>
          </div>
        </t-form-item>

        <t-form-item label="公告内容" required>
          <MdEditor
            v-model="formData.content"
            class="notice-editor"
            language="zh-CN"
            :toolbars="toolbars"
            preview-theme="github"
          />
        </t-form-item>
      </t-form>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import dayjs from "dayjs";
import type { TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";
import { MdEditor, type ToolbarNames } from "md-editor-v3";
import "md-editor-v3/lib/style.css";
import request from "@/utils/axios";

// ─── 类型 ─────────────────────────────────────────────────────────────────────

type ApiResponse<T> = {
  code: number;
  data: T;
  message: string;
};

type NoticeRecord = {
  content: string;
  createTime: number;
  enable: number; // 0 禁用 | 1 启用
  id: number;
};

type NoticeListData = {
  data: NoticeRecord[];
  total: number;
};

type NoticeListParams = {
  content?: string;
  createTimeEnd?: number;
  createTimeStart?: number;
  enable?: number;
  id?: number;
  limit: number;
  page: number;
};

type NoticeFormMode = "create" | "edit";

type NoticeFormData = {
  content: string;
  enable: boolean;
  id?: number;
};

// ─── 工具栏 ───────────────────────────────────────────────────────────────────

const toolbars: ToolbarNames[] = [
  "bold", "underline", "italic", "strikeThrough",
  "title", "sub", "sup", "quote",
  "unorderedList", "orderedList", "task",
  "codeRow", "code", "link", "image", "table",
  "mermaid", "katex",
  "preview", "fullscreen",
];

// ─── 筛选状态 ─────────────────────────────────────────────────────────────────

type NoticeFilters = {
  content: string;
  createTimeRange: [string, string] | [];
  enable: number | undefined;
  id: number | undefined;
};

const filters = reactive<NoticeFilters>({
  content: "",
  createTimeRange: [],
  enable: undefined,
  id: undefined,
});

const appliedFilters = reactive<NoticeFilters>({
  content: "",
  createTimeRange: [],
  enable: undefined,
  id: undefined,
});

// ─── 列表状态 ─────────────────────────────────────────────────────────────────

const notices = ref<NoticeRecord[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);
const togglingIds = ref<Set<number>>(new Set());

const pagination = reactive<NonNullable<TableProps["pagination"]>>({
  current: 1,
  pageSize: 10,
  total: 0,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [5, 10, 20],
});

const columns: NonNullable<TableProps["columns"]> = [
  { colKey: "id", title: "ID", width: 80, align: "center" },
  { colKey: "content", title: "内容", minWidth: 420, ellipsis: true },
  { colKey: "createTime", title: "创建时间", width: 190, align: "center" },
  { colKey: "action", title: "操作", width: 140, align: "center", fixed: "right" },
];

// ─── 弹窗状态 ─────────────────────────────────────────────────────────────────

const dialogVisible = ref(false);
const dialogMode = ref<NoticeFormMode>("create");
const formData = reactive<NoticeFormData>({ content: "", enable: true });

// ─── 接口封装 ─────────────────────────────────────────────────────────────────

function apiGetNotice(params: NoticeListParams) {
  return request.post("/notice/getNotice", params) as Promise<ApiResponse<NoticeListData>>;
}

function apiAddNotice(params: { content: string; enable: number }) {
  return request.post("/notice/addNotice", params) as Promise<ApiResponse<null>>;
}

function apiEditNotice(params: { content: string; id: number }) {
  return request.post("/notice/editNotice", params) as Promise<ApiResponse<string>>;
}

function apiDeleteNotice(params: { id: number }) {
  return request.post("/notice/deleteNotice", params) as Promise<ApiResponse<string>>;
}

function apiEditNoticeEnable(params: { enable: number; id: number }) {
  return request.post("/notice/editNoticeEnable", params) as Promise<ApiResponse<string>>;
}

// ─── 工具函数 ─────────────────────────────────────────────────────────────────

function formatTimestamp(value: number) {
  if (!value) return "-";
  return dayjs(value).format("YYYY-MM-DD HH:mm:ss");
}

function stripMarkdown(value: string) {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_~\-]+/g, " ")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatContentPreview(value: string) {
  const plain = stripMarkdown(value);
  if (!plain) return "-";
  return plain.length > 120 ? `${plain.slice(0, 120)}...` : plain;
}

function resolveMessage(response: ApiResponse<null | string>, fallback: string) {
  if (typeof response.data === "string" && response.data) return response.data;
  return response.message || fallback;
}

// ─── 筛选 & 分页 ──────────────────────────────────────────────────────────────

function syncAppliedFilters() {
  appliedFilters.id = filters.id;
  appliedFilters.content = filters.content;
  appliedFilters.enable = filters.enable;
  appliedFilters.createTimeRange = [...filters.createTimeRange] as typeof filters.createTimeRange;
}

function buildListPayload(): NoticeListParams {
  const payload: NoticeListParams = {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 10),
  };
  if (appliedFilters.id !== undefined) payload.id = appliedFilters.id;
  if (appliedFilters.content.trim()) payload.content = appliedFilters.content.trim();
  if (appliedFilters.enable !== undefined) payload.enable = appliedFilters.enable;
  const [start, end] = appliedFilters.createTimeRange;
  if (start) payload.createTimeStart = dayjs(start).valueOf();
  if (end) payload.createTimeEnd = dayjs(end).valueOf();
  return payload;
}

async function fetchNoticeList() {
  listLoading.value = true;
  try {
    const res = await apiGetNotice(buildListPayload());
    notices.value = res.data?.data ?? [];
    pagination.total = Number(res.data?.total || 0);
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    listLoading.value = false;
  }
}

function handleSearch() {
  syncAppliedFilters();
  pagination.current = 1;
  fetchNoticeList();
}

function handleReset() {
  filters.id = undefined;
  filters.content = "";
  filters.enable = undefined;
  filters.createTimeRange = [];
  handleSearch();
}

const onPageChange: TableProps["onPageChange"] = (pageInfo) => {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchNoticeList();
};

// ─── 弹窗操作 ─────────────────────────────────────────────────────────────────

function openCreateDialog() {
  dialogMode.value = "create";
  Object.assign(formData, { content: "", enable: true, id: undefined });
  dialogVisible.value = true;
}

function openEditDialog(row: NoticeRecord) {
  dialogMode.value = "edit";
  Object.assign(formData, { id: row.id, content: row.content, enable: row.enable === 1 });
  dialogVisible.value = true;
}

function handleCloseDialog() {
  dialogVisible.value = false;
}

function handleDialogVisibleChange(value: boolean) {
  dialogVisible.value = value;
}

async function handleSubmit() {
  if (!formData.content.trim()) {
    MessagePlugin.warning("请输入公告内容");
    return;
  }

  submitLoading.value = true;
  try {
    if (dialogMode.value === "create") {
      const res = await apiAddNotice({
        content: formData.content.trim(),
        enable: formData.enable ? 1 : 0,
      });
      MessagePlugin.success(resolveMessage(res, "新增成功"));
      pagination.current = 1;
    } else {
      if (!formData.id) {
        MessagePlugin.warning("缺少公告 ID，无法编辑");
        return;
      }
      const res = await apiEditNotice({ id: formData.id, content: formData.content.trim() });
      MessagePlugin.success(resolveMessage(res, "更新成功"));
    }
    dialogVisible.value = false;
    await fetchNoticeList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

// ─── 启用状态切换 ─────────────────────────────────────────────────────────────

async function handleToggleEnable(id: number, value: string | number | boolean) {
  if (togglingIds.value.has(id)) return;
  togglingIds.value = new Set([...togglingIds.value, id]);
  try {
    const enable = value ? 1 : 0;
    const res = await apiEditNoticeEnable({ id, enable });
    MessagePlugin.success(resolveMessage(res, enable === 1 ? "已启用" : "已禁用"));
    const target = notices.value.find((item) => item.id === id);
    if (target) target.enable = enable;
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    const next = new Set(togglingIds.value);
    next.delete(id);
    togglingIds.value = next;
  }
}

// ─── 删除 ─────────────────────────────────────────────────────────────────────

function handleDelete(row: NoticeRecord) {
  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除公告 #${row.id} 吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async () => {
      try {
        const currentPage = Number(pagination.current || 1);
        if (notices.value.length === 1 && currentPage > 1) {
          pagination.current = currentPage - 1;
        }
        const res = await apiDeleteNotice({ id: row.id });
        MessagePlugin.success(resolveMessage(res, "删除成功"));
        await fetchNoticeList();
      } catch (err: any) {
        MessagePlugin.error(err?.message ?? "操作失败");
      } finally {
        dialog.hide();
      }
    },
    onClose: () => dialog.hide(),
  });
}

// ─── 挂载 ─────────────────────────────────────────────────────────────────────

onMounted(() => {
  syncAppliedFilters();
  fetchNoticeList();
});
</script>

<style lang="scss" scoped>
.notice-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;

  .filter-card,
  .table-card {
    border-radius: 12px;
  }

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
  }

  .table-title {
    font-size: 16px;
    font-weight: 600;
    color: var(--td-text-color-primary);
  }

  .table-subtitle {
    margin-top: 4px;
    font-size: 12px;
    color: var(--td-text-color-placeholder);
  }

  .content-cell {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 0;
  }

  .content-text {
    line-height: 1.7;
    color: var(--td-text-color-primary);
    word-break: break-word;
  }

  .content-length {
    font-size: 12px;
    color: var(--td-text-color-placeholder);
  }

  .row-actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  .notice-form {
    margin-top: 8px;
  }

  .switch-field {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    min-height: 40px;
  }

  .switch-label {
    color: var(--td-text-color-secondary);
  }

  .notice-editor {
    width: 100%;
  }

  :deep(.md-editor) {
    height: 480px;
  }
}

@media (max-width: 1200px) {
  .notice-page .filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .notice-page {
    padding: 12px;

    .filter-grid {
      grid-template-columns: 1fr;
    }

    .filter-actions {
      justify-content: flex-start;
    }

    .table-header {
      flex-direction: column;
      align-items: flex-start;
    }

    :deep(.md-editor) {
      height: 360px;
    }
  }
}
</style>
