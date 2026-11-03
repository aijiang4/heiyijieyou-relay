<template>
    <t-dialog v-model:visible="visible" header="修改密码" width="460px" attach="body" :on-confirm="handleSubmit" :on-close="handleClose">
        <div class="changePassword p-4">
            <t-form ref="formRef" :data="formData" :rules="rules" label-width="80px" @submit="onFormSubmit">
                <t-form-item label="旧密码" name="oldPassword">
                    <t-input v-model="formData.oldPassword" type="password" placeholder="请输入旧密码" clearable />
                </t-form-item>
                <t-form-item label="新密码" name="newPassword">
                    <t-input v-model="formData.newPassword" type="password" placeholder="请输入新密码" clearable />
                </t-form-item>
                <t-form-item label="确认密码" name="confirmPassword">
                    <t-input v-model="formData.confirmPassword" type="password" placeholder="请再次输入新密码" clearable />
                </t-form-item>
            </t-form>
        </div>
    </t-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import type { FormInstanceFunctions } from "tdesign-vue-next";
import { MessagePlugin } from "tdesign-vue-next";
import axios from "@/utils/axios";

interface Props {
    modelValue: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits(["update:modelValue"]);

const visible = ref(props.modelValue);
const formRef = ref<FormInstanceFunctions>();

// 双向绑定 visible
watch(
    () => props.modelValue,
    (val) => {
        visible.value = val;
    }
);
watch(visible, (val) => {
    emit("update:modelValue", val);
});

// 表单数据
const formData = ref({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
});

// 自定义验证：确认密码与新密码一致
const validateConfirmPassword = (val: string) => {
    if (val !== formData.value.newPassword) {
        return { result: false, message: "两次输入的密码不一致", type: "error" as const };
    }
    return true;
};

// 表单验证规则
const rules = {
    oldPassword: [
        { required: true, message: "请输入旧密码", type: "error" as const },
        { min: 6, message: "密码长度不能少于6位", type: "warning" as const },
    ],
    newPassword: [
        { required: true, message: "请输入新密码", type: "error" as const },
        { min: 6, message: "密码长度不能少于6位", type: "warning" as const },
    ],
    confirmPassword: [
        { required: true, message: "请再次输入新密码", type: "error" as const },
        { validator: validateConfirmPassword },
    ],
};

// 提交表单
async function handleSubmit() {
    try {
        const result = await formRef.value?.validate();
        // TDesign 的 validate 返回结果可能是 boolean 或 FormValidateResult
        if (result === true || (result && typeof result === 'object' && Object.keys(result).length === 0)) {
            await axios.post("/api/web/user/changePassword", {
                oldPassword: formData.value.oldPassword,
                newPassword: formData.value.newPassword,
            });
            MessagePlugin.success("密码修改成功");
            handleClose();
        }
    } catch (err: any) {
        // 如果是表单验证失败，TDesign 会自动显示错误信息
        if (err?.message && err.message !== 'validate error') {
            MessagePlugin.error(err.message || "修改失败");
        }
    }
}

// 表单提交事件（备用）
function onFormSubmit() {
    // 可以通过表单的 submit 事件触发
}

// 关闭弹窗，重置表单
function handleClose() {
    formData.value = {
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
    };
    formRef.value?.clearValidate();
    visible.value = false;
}
</script>

<style scoped>
.changePassword {
    padding: 20px 0;
}
</style>