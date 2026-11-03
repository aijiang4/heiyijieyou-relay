<template>
  <div class="main c">
    <div class="box f">
      <div class="info fc je">
        <img src="@/assets/404.png" alt="" />
        <span class="text">
          <i-leaves-two theme="filled" size="24" fill="#18A058" />
          页面不存在
        </span>
        <t-button class="btn" @click="back">返回首页</t-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const router = useRouter();
function back() {
  router.push("/login");
}
</script>

<style lang="scss" scoped>
.main {
  height: 100vh;
  .info {
    .title {
      font-size: 150px;
      font-weight: 1000;
    }
    .text {
      font-size: 30px;
      font-weight: 600;
    }
    .btn {
      margin-top: 20px;
    }
  }
}
:deep(.lottie-animation-container) {
  margin: 0;
}
</style>
