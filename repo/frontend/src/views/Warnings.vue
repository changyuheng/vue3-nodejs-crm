<template>
  <div class="warnings-page">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>回访预警</span>
          <el-tag type="warning">超过 {{ warningDays }} 天未跟进的客户</el-tag>
        </div>
      </template>
      
      <el-table :data="warnings" stripe v-loading="loading">
        <el-table-column prop="company_name" label="公司名称" min-width="150" />
        <el-table-column prop="contact_person" label="联系人" width="100" />
        <el-table-column prop="phone" label="电话" width="130" />
        <el-table-column prop="cooperation_status" label="合作状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.cooperation_status)">{{ row.cooperation_status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="last_follow_time" label="最后跟进时间" width="160">
          <template #default="{ row }">
            <span :class="{ 'warning-text': !row.last_follow_time }">
              {{ row.last_follow_time ? formatDate(row.last_follow_time) : '从未跟进' }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="sales_name" label="业务员" width="100" />
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleFollow(row)">立即跟进</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 跟进对话框 -->
    <el-dialog v-model="followDialogVisible" title="客户跟进登记" width="500px">
      <el-form :model="followForm" :rules="followRules" ref="followFormRef" label-width="100px">
        <el-form-item label="客户">
          <el-input :value="currentCustomer?.company_name" disabled />
        </el-form-item>
        <el-form-item label="跟进方式" prop="follow_method">
          <el-select v-model="followForm.follow_method" style="width: 100%;">
            <el-option label="电话沟通" value="电话沟通" />
            <el-option label="微信沟通" value="微信沟通" />
            <el-option label="上门拜访" value="上门拜访" />
            <el-option label="邮件沟通" value="邮件沟通" />
            <el-option label="其他" value="其他" />
          </el-select>
        </el-form-item>
        <el-form-item label="沟通内容" prop="content">
          <el-input v-model="followForm.content" type="textarea" :rows="4" />
        </el-form-item>
        <el-form-item label="计划回访">
          <el-date-picker v-model="followForm.next_visit_date" type="date" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="followDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitFollow">提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import api from '../api'

const loading = ref(false)
const warnings = ref([])
const warningDays = ref(30)
const followDialogVisible = ref(false)
const currentCustomer = ref(null)
const followFormRef = ref(null)

const followForm = ref({
  customer_id: '',
  follow_method: '',
  content: '',
  next_visit_date: ''
})

const followRules = {
  follow_method: [{ required: true, message: '请选择跟进方式', trigger: 'change' }],
  content: [{ required: true, message: '请输入沟通内容', trigger: 'blur' }]
}

const getStatusType = (status) => {
  const types = { '潜在客户': 'info', '意向客户': 'warning', '成交客户': 'success', '已流失': 'danger' }
  return types[status] || 'info'
}

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const loadData = async () => {
  loading.value = true
  try {
    warnings.value = await api.get('/follows/warnings')
  } finally {
    loading.value = false
  }
}

const loadSettings = async () => {
  const res = await api.get('/system/settings')
  warningDays.value = res.visit_warning_days || 30
}

const handleFollow = (row) => {
  currentCustomer.value = row
  followForm.value = { customer_id: row.id, follow_method: '', content: '', next_visit_date: '' }
  followDialogVisible.value = true
}

const submitFollow = async () => {
  const valid = await followFormRef.value.validate().catch(() => false)
  if (!valid) return
  
  await api.post('/follows', followForm.value)
  ElMessage.success('跟进登记成功')
  followDialogVisible.value = false
  loadData()
}

onMounted(() => {
  loadData()
  loadSettings()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.warning-text {
  color: #f56c6c;
  font-weight: bold;
}
</style>
