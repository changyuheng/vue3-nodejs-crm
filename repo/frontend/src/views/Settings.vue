<template>
  <div class="settings-page">
    <el-row :gutter="20">
      <el-col :span="12">
        <el-card shadow="never">
          <template #header><span>系统参数设置</span></template>
          <el-form :model="settings" label-width="150px">
            <el-form-item label="公司名称">
              <el-input v-model="settings.company_name" />
            </el-form-item>
            <el-form-item label="回访预警天数">
              <el-input-number v-model="settings.visit_warning_days" :min="1" />
            </el-form-item>
            <el-form-item label="合同到期预警天数">
              <el-input-number v-model="settings.contract_warning_days" :min="1" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="saveSettings">保存设置</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card shadow="never">
          <template #header><span>数据备份</span></template>
          <el-button type="primary" @click="handleBackup">下载数据库备份</el-button>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top: 20px;">
      <el-col :span="24">
        <el-card shadow="never">
          <template #header><span>操作日志</span></template>
          <el-table :data="logs" stripe v-loading="loading">
            <el-table-column prop="user_name" label="操作人" width="100" />
            <el-table-column prop="module" label="模块" width="100" />
            <el-table-column prop="action" label="操作" width="100" />
            <el-table-column prop="detail" label="详情" min-width="200" show-overflow-tooltip />
            <el-table-column prop="ip" label="IP" width="130" />
            <el-table-column prop="created_at" label="时间" width="160">
              <template #default="{ row }">
                {{ formatDate(row.created_at) }}
              </template>
            </el-table-column>
          </el-table>
          <div class="pagination-container">
            <el-pagination
              v-model:current-page="pagination.page"
              v-model:page-size="pagination.pageSize"
              :total="pagination.total"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next"
              @size-change="loadLogs"
              @current-change="loadLogs"
            />
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import api from '../api'

const loading = ref(false)
const logs = ref([])
const settings = ref({
  company_name: '',
  visit_warning_days: 30,
  contract_warning_days: 30
})
const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const loadSettings = async () => {
  const res = await api.get('/system/settings')
  settings.value = { ...settings.value, ...res }
}

const saveSettings = async () => {
  await api.put('/system/settings', settings.value)
  ElMessage.success('保存成功')
}

const loadLogs = async () => {
  loading.value = true
  try {
    const res = await api.get('/system/logs', { params: pagination })
    logs.value = res.list
    pagination.total = res.total
  } finally {
    loading.value = false
  }
}

const handleBackup = async () => {
  try {
    const response = await fetch('/api/system/backup', {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
    const blob = await response.blob()
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `crm_backup_${new Date().toISOString().split('T')[0]}.db`
    a.click()
    window.URL.revokeObjectURL(url)
    ElMessage.success('备份下载成功')
  } catch (error) {
    ElMessage.error('备份失败')
  }
}

onMounted(() => {
  loadSettings()
  loadLogs()
})
</script>

<style scoped>
.pagination-container {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
