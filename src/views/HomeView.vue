<script setup>
import DesignSetting from '@/components/DesignSetting.vue';
import LayerPanel from '@/components/LayerPanel.vue';
import MoreApp from '@/components/MoreApp.vue';
</script>

<template>
  <el-row :gutter="20">
    <el-col :xs="24" :sm="24" :md="12" :lg="12" :xl="12">
      <!-- 画布由父级（MainView）通过 slot 提供，保持唯一实例以便导出复用 ref -->
      <slot name="canvas" />
    </el-col>
    <el-col :xs="24" :sm="24" :md="12" :lg="12" :xl="12">
      <DesignSetting />
      <LayerPanel />
      <MoreApp class="Objection-Card"/>
    </el-col>
  </el-row>
</template>

<style scoped>
.el-row {
  margin-bottom: 20px;
}

.el-col {
  border-radius: 4px;
}

.Objection-Card {
  display: block;          
  margin: 20px auto 0;     
  width: fit-content;     
}

@media screen and (min-width: 768px) {
  .el-col {
    margin-bottom: 0;
  }
}
</style>