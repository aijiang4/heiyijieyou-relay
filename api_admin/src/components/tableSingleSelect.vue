<template>
  <div class="table-single-select">
    <div class="trigger-row">
      <t-input
        :model-value="displayText"
        readonly
        :placeholder="placeholder"
        @click="openDialog"
      />
      <t-button theme="primary" variant="outline" @click="openDialog">选择</t-button>
    </div>

    <t-dialog
      :visible="dialogVisible"
      :header="title"
      width="980px"
      confirm-btn="关闭"
      @confirm="handleClose"
      @close="handleClose"
      @update:visible="handleVisibleChange"
    >
      <div class="dialog-body">
        <div v-if="searchFields.length" class="filter-card">
          <div class="filter-grid">
            <template v-for="field in searchFields" :key="field.key">
              <t-input
                v-if="field.type !== 'number'"
                v-model="searchValues[field.key]"
                clearable
                :label="field.label"
                :placeholder="field.placeholder || `请输入${field.label}`"
              />
              <t-input-number
                v-else
                v-model="searchValues[field.key]"
                style="width: 100%"
                theme="normal"
                :label="field.label"
                :min="field.min"
                :max="field.max"
                :placeholder="field.placeholder || `请输入${field.label}`"
              />
            </template>
          </div>
          <div class="filter-actions">
            <t-button theme="primary" @click="handleSearch">查询</t-button>
            <t-button variant="outline" @click="handleReset">重置</t-button>
          </div>
        </div>

        <t-table
          row-key="__selectorRowKey"
          :data="tableData"
          :columns="tableColumns"
          :loading="listLoading"
          :pagination="pagination"
          :hover="true"
          table-layout="fixed"
          @page-change="onPageChange"
        >
          <template #selectorAction="{ row }">
            <t-button theme="primary" variant="text" @click="handleSelect(row)">选择</t-button>
          </template>
        </t-table>
      </div>
    </t-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import request from "@/utils/axios";
import type { TableProps } from "tdesign-vue-next";

type Primitive = number | string;

type SearchField = {
  key: string;
  label: string;
  max?: number;
  min?: number;
  placeholder?: string;
  type?: "input" | "number";
};

type ListResponse<RowData> = {
  code: number;
  data: {
    data: RowData[];
    total: number;
  };
  message: string;
};

type RowData = Record<string, any>;

const props = withDefaults(
  defineProps<{
    apiPath: string;
    columns: NonNullable<TableProps["columns"]>;
    extraParams?: Record<string, unknown>;
    labelKey?: string;
    modelValue?: Primitive | null;
    pageSize?: number;
    placeholder?: string;
    searchFields?: SearchField[];
    title: string;
    valueKey?: string;
  }>(),
  {
    extraParams: () => ({}),
    labelKey: "name",
    modelValue: undefined,
    pageSize: 5,
    placeholder: "点击选择",
    searchFields: () => [],
    valueKey: "id",
  },
);

const emit = defineEmits<{
  "update:modelValue": [value: Primitive | undefined];
  select: [row: RowData | null];
}>();

const dialogVisible = ref(false);
const listLoading = ref(false);
const tableData = ref<RowData[]>([]);
const selectedLabel = ref("");
const searchValues = reactive<Record<string, string | number | undefined>>({});

const pagination = reactive<NonNullable<TableProps["pagination"]>>({
  current: 1,
  pageSize: props.pageSize,
  total: 0,
  showJumper: true,
  showPageSize: true,
  pageSizeOptions: [5, 10, 20],
});

const tableColumns = computed<NonNullable<TableProps["columns"]>>(() => {
  return [
    ...props.columns,
    { colKey: "selectorAction", title: "操作", width: 90, align: "center", fixed: "right" },
  ];
});

const displayText = computed(() => {
  if (selectedLabel.value) {
    return selectedLabel.value;
  }
  if (props.modelValue === undefined || props.modelValue === null || props.modelValue === "" || props.modelValue === 0) {
    return "";
  }
  return String(props.modelValue);
});

function buildPayload() {
  const payload: Record<string, unknown> = {
    ...props.extraParams,
    page: Number(pagination.current || 1),
    limit: Number(pagination.pageSize || props.pageSize),
  };

  props.searchFields.forEach((field) => {
    const currentValue = searchValues[field.key];
    if (field.type === "number") {
      if (currentValue !== undefined && currentValue !== null && currentValue !== "") {
        payload[field.key] = currentValue;
      }
      return;
    }

    const text = typeof currentValue === "string" ? currentValue.trim() : "";
    if (text) {
      payload[field.key] = text;
    }
  });

  return payload;
}

async function fetchList() {
  listLoading.value = true;
  try {
    const response = (await request.post(props.apiPath, buildPayload())) as ListResponse<RowData>;
    tableData.value = (response.data?.data || []).map((item, index) => ({
      ...item,
      __selectorRowKey: `${item[props.valueKey]}-${index}`,
    }));
    pagination.total = Number(response.data?.total || 0);
  } finally {
    listLoading.value = false;
  }
}

async function fetchSelectedLabel(value?: Primitive | null) {
  if (value === undefined || value === null || value === "" || value === 0) {
    selectedLabel.value = "";
    return;
  }

  try {
    const response = (await request.post(props.apiPath, {
      ...props.extraParams,
      page: 1,
      limit: 1,
      [props.valueKey]: value,
    })) as ListResponse<RowData>;
    const row = response.data?.data?.[0];
    selectedLabel.value = row?.[props.labelKey] ? String(row[props.labelKey]) : String(value);
  } catch {
    selectedLabel.value = String(value);
  }
}

function openDialog() {
  dialogVisible.value = true;
  pagination.current = 1;
  fetchList();
}

function handleVisibleChange(value: boolean) {
  dialogVisible.value = value;
}

function handleClose() {
  dialogVisible.value = false;
}

function handleSearch() {
  pagination.current = 1;
  fetchList();
}

function handleReset() {
  props.searchFields.forEach((field) => {
    searchValues[field.key] = undefined;
  });
  handleSearch();
}

function handleSelect(row: RowData) {
  const selectedValue = row?.[props.valueKey];
  emit("update:modelValue", selectedValue);
  emit("select", row);
  selectedLabel.value = row?.[props.labelKey] ? String(row[props.labelKey]) : String(selectedValue ?? "");
  handleClose();
}

const onPageChange: TableProps["onPageChange"] = (pageInfo) => {
  pagination.current = pageInfo.current;
  pagination.pageSize = pageInfo.pageSize;
  fetchList();
};

watch(
  () => props.modelValue,
  (value) => {
    fetchSelectedLabel(value);
  },
  { immediate: true },
);
</script>

<style lang="scss" scoped>
.table-single-select {
  .trigger-row {
    display: flex;
    gap: 12px;
  }

  .trigger-row :deep(.t-input) {
    cursor: pointer;
  }

  .dialog-body {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .filter-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }

  .filter-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 16px;
  }
}

@media (max-width: 768px) {
  .table-single-select {
    .trigger-row {
      flex-direction: column;
    }

    .filter-grid {
      grid-template-columns: 1fr;
    }

    .filter-actions {
      justify-content: flex-start;
      flex-wrap: wrap;
    }
  }
}
</style>