<template>
  <div class="announcement-page">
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
        :data="announcements"
        :columns="columns"
        :loading="listLoading"
        :pagination="pagination"
        :hover="true"
        table-layout="fixed"
        @page-change="onPageChange"
      >
        <template #createTime="{ row }">
          {{ formatTimestamp(row.createTime) }}
        </template>
        <template #action="{ row }">
          <t-space>
            <t-button theme="primary" variant="text" @click="openEditDialog(row)">编辑</t-button>
            <t-button theme="danger" variant="text" @click="handleDelete(row)">删除</t-button>
          </t-space>
        </template>
      </t-table>
    </t-card>

    <t-dialog
      v-model:visible="dialogVisible"
      :header="editingId ? '编辑公告' : '新增公告'"
      :confirm-btn="{ content: editingId ? '保存' : '发布', loading: submitLoading }"
      cancel-btn="取消"
      width="860px"
      @confirm="handleSubmit"
      @close="handleDialogClose"
    >
      <div class="dialog-body">
        <t-form ref="formRef" :data="formData" :rules="formRules" label-align="top">
          <t-form-item label="公告内容" name="content">
            <MdEditor
              :key="dialogKey"
              v-model="formData.content"
              language="zh-CN"
              class="md-editor"
            />
          </t-form-item>
        </t-form>
      </div>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import dayjs from "dayjs";
import { MdEditor } from "md-editor-v3";
import "md-editor-v3/lib/style.css";
import request from "@/utils/axios";
import type { FormInstanceFunctions, TableProps } from "tdesign-vue-next";
import { DialogPlugin, MessagePlugin } from "tdesign-vue-next";

type TAnnouncement = {
  id: number;
  content: string;
  createTime: number;
};

type AnnouncementListData = {
  data: TAnnouncement[];
  total: number;
};

type ApiResponse<T> = {
  code: number;
  data: T;
  message: string;
};

const announcements = ref<TAnnouncement[]>([]);
const listLoading = ref(false);
const submitLoading = ref(false);
const dialogVisible = ref(false);
const editingId = ref<number | null>(null);
const dialogKey = ref(0);
const formRef = ref<FormInstanceFunctions>();

const formData = reactive({ content: "" });

const formRules = {
  content: [{ required: true, message: "请输入公告内容", trigger: "blur" }],
};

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
  { colKey: "content", title: "公告内容", ellipsis: true },
  { colKey: "createTime", title: "发布时间", width: 200, align: "center" },
  { colKey: "action", title: "操作", width: 160, align: "center", fixed: "right" },
];

function getAnnouncementList() {
  return request.post("/announcement/getAnnouncement", {
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || 10),
  }) as Promise<ApiResponse<AnnouncementListData>>;
}

function addAnnouncement(content: string) {
  return request.post("/announcement/addAnnouncement", { content }) as Promise<ApiResponse<null>>;
}

function deleteAnnouncement(id: number) {
  return request.post("/announcement/deleteAnnouncement", { id }) as Promise<ApiResponse<null>>;
}

function updateAnnouncement(id: number, content: string) {
  return request.post("/announcement/updateAnnouncement", { id, content }) as Promise<ApiResponse<null>>;
}

async function fetchList() {
  listLoading.value = true;
  try {
    const response = await getAnnouncementList();
    announcements.value = response.data?.data ?? [];
    pagination.total = Number(response.data?.total || 0);
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "获取列表失败");
  } finally {
    listLoading.value = false;
  }
}

const onPageChange: TableProps["onPageChange"] = function (pageInfo) {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchList();
};

function openCreateDialog() {
  editingId.value = null;
  formData.content = "";
  dialogKey.value++;
  dialogVisible.value = true;
}

function openEditDialog(row: TAnnouncement) {
  editingId.value = row.id;
  formData.content = row.content;
  dialogKey.value++;
  dialogVisible.value = true;
}

function handleDialogClose() {
  formRef.value?.clearValidate();
}

async function handleSubmit() {
  const result = await formRef.value?.validate();
  if (result !== true) return;

  submitLoading.value = true;
  try {
    const content = formData.content.trim();
    const response = editingId.value
      ? await updateAnnouncement(editingId.value, content)
      : await addAnnouncement(content);
    MessagePlugin.success(response.message || (editingId.value ? "保存成功" : "发布成功"));
    dialogVisible.value = false;
    if (!editingId.value) pagination.current = 1;
    await fetchList();
  } catch (err: any) {
    MessagePlugin.error(err?.message ?? "操作失败");
  } finally {
    submitLoading.value = false;
  }
}

function formatTimestamp(value: number) {
  return dayjs(value).format("YYYY-MM-DD HH:mm:ss");
}

function handleDelete(row: TAnnouncement) {
  const dialog = DialogPlugin.confirm({
    header: "确认删除",
    body: `确认删除该公告吗？`,
    confirmBtn: { content: "删除", theme: "danger" },
    cancelBtn: "取消",
    onConfirm: async () => {
      const currentPage = Number(pagination.current || 1);
      if (announcements.value.length === 1 && currentPage > 1) {
        pagination.current = currentPage - 1;
      }
      try {
        const response = await deleteAnnouncement(row.id);
        MessagePlugin.success(response.message || "删除成功");
        await fetchList();
      } catch (err: any) {
        MessagePlugin.error(err?.message ?? "操作失败");
      }
      dialog.hide();
    },
    onClose: () => {
      dialog.hide();
    },
  });
}

onMounted(() => {
  fetchList();
});
</script>

<style lang="scss" scoped>
.announcement-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;

  .table-card {
    border-radius: 12px;
  }

  .table-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;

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
  }

  .dialog-body {
    padding: 8px 0;
  }
}
</style>
