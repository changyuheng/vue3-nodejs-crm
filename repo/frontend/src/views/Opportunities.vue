<template>
  <div class="opportunities-page">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>商机立项审批</span>
          <el-button type="primary" @click="handleAdd" v-if="userStore.user?.role === 'sales'">
            <el-icon><Plus /></el-icon>申请商机
          </el-button>
        </div>
      </template>
      
      <el-form :inline="true" :model="searchForm" class="search-form">
        <el-form-item label="状态">
          <el-select v-model="searchForm.status" placeholder="全部" clearable>
            <el-option label="待审批" value="pending" />
            <el-option label="已通过" value="approved" />
            <el-option label="已驳回" value="rejected" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">搜索</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="opportunities" stripe v-loading="loading">
        <el-table-column prop="title" label="商机名称" min-width="150" />
        <el-table-column prop="company_name" label="客户名称" min-width="150" />
        <el-table-column prop="amount" label="金额" width="120">
          <template #default="{ row }">
            {{ row.amount ? `¥${row.amount.toLocaleString()}` : '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="reject_reason" label="驳回原因" min-width="150" show-overflow-tooltip />
        <el-table-column prop="sales_name" label="申请人" width="100" />
        <el-table-column prop="created_at" label="申请时间" width="160">
          <template #default="{ row }">
            {{ formatDate(row.created_at) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 'pending' && canApprove">
              <el-button type="success" link @click="handleApprove(row, 'approved')">通过</el-button>
              <el-button type="danger" link @click="handleApprove(row, 'rejected')">驳回</el-button>
            </template>
            <el-button type="danger" link @click="handleDelete(row)" v-if="row.status === 'pending' && row.sales_id === userStore.user?.id">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-container">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </el-card>

    <!-- 新增商机对话框 -->
    <el-dialog v-model="dialogVisible" title="申请商机立项" width="500px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="客户" prop="customer_id">
          <el-select v-model="form.customer_id" placeholder="请选择客户" style="width: 100%;" filterable>
            <el-option v-for="c in customers" :key="c.id" :label="c.company_name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="商机名称" prop="title">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item label="预估金额" prop="amount">
          <el-input-number v-model="form.amount" :min="0" :precision="2" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">提交申请</el-button>
      </template>
    </el-dialog>

    <!-- 驳回原因对话框 -->
    <el-dialog v-model="rejectDialogVisible" title="驳回原因" width="400px">
      <el-input v-model="rejectReason" type="textarea" :rows="3" placeholder="请输入驳回原因" />
      <template #footer>
        <el-button @click="rejectDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmReject">确定驳回</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useUserStore } from '../store/user'
import { ElMessage } from 'element-plus'
import api from '../api'

const userStore = useUserStore()
const loading = ref(false)
const opportunities = ref([])
const customers = ref([])
const dialogVisible = ref(false)
const rejectDialogVisible = ref(false)
const currentOpportunity = ref(null)
const rejectReason = ref('')
const formRef = ref(null)

const searchForm = reactive({ status: '' })
const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

const form = ref({ customer_id: '', title: '', amount: 0 })

const rules = {
  customer_id: [{ required: true, message: '请选择客户', trigger: 'change' }],
  title: [{ required: true, message: '请输入商机名称', trigger: 'blur' }]
}

const canApprove = computed(() => ['admin', 'manager'].includes(userStore.user?.role))

const getStatusType = (status) => {
  const types = { pending: 'warning', approved: 'success', rejected: 'danger' }
  return types[status] || 'info'
}

const getStatusText = (status) => {
  const texts = { pending: '待审批', approved: '已通过', rejected: '已驳回' }
  return texts[status] || status
}

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const loadData = async () => {
  loading.value = true
  try {
    const params = { ...searchForm, ...pagination }
    const res = await api.get('/opportunities', { params })
    opportunities.value = res.list
    pagination.total = res.total
  } finally {
    loading.value = false
  }
}

const loadCustomers = async () => {
  const res = await api.get('/customers', { params: { pageSize: 1000 } })
  customers.value = res.list
}

const handleAdd = () => {
  form.value = { customer_id: '', title: '', amount: 0 }
  dialogVisible.value = true
}

const handleSubmit = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  
  await api.post('/opportunities', form.value)
  ElMessage.success('申请提交成功')
  dialogVisible.value = false
  loadData()
}

const handleApprove = (row, status) => {
  if (status === 'rejected') {
    currentOpportunity.value = row
    rejectReason.value = ''
    rejectDialogVisible.value = true
  } else {
    doApprove(row.id, status)
  }
}

const confirmReject = () => {
  doApprove(currentOpportunity.value.id, 'rejected', rejectReason.value)
  rejectDialogVisible.value = false
}

const doApprove = async (id, status, reject_reason = '') => {
  await api.put(`/opportunities/${id}/approve`, { status, reject_reason })
  ElMessage.success('审批完成')
  loadData()
}

const handleDelete = async (row) => {
  await api.delete(`/opportunities/${row.id}`)
  ElMessage.success('删除成功')
  loadData()
}

onMounted(() => {
  loadData()
  loadCustomers()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.search-form {
  margin-bottom: 16px;
}

.pagination-container {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
