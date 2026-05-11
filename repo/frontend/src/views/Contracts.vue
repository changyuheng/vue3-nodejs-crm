<template>
  <div class="contracts-page">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>合同管理</span>
          <el-button type="primary" @click="handleAdd">
            <el-icon><Plus /></el-icon>录入合同
          </el-button>
        </div>
      </template>
      
      <el-form :inline="true" :model="searchForm" class="search-form">
        <el-form-item label="状态">
          <el-select v-model="searchForm.status" placeholder="全部" clearable>
            <el-option label="有效" value="有效" />
            <el-option label="已续签" value="已续签" />
            <el-option label="已终止" value="已终止" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">搜索</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="contracts" stripe v-loading="loading">
        <el-table-column prop="contract_no" label="合同编号" width="150" />
        <el-table-column prop="company_name" label="客户名称" min-width="150" />
        <el-table-column prop="amount" label="金额" width="120">
          <template #default="{ row }">
            {{ row.amount ? `¥${row.amount.toLocaleString()}` : '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="start_date" label="开始日期" width="120" />
        <el-table-column prop="end_date" label="结束日期" width="120" />
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="sales_name" label="业务员" width="100" />
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleRenew(row)" v-if="row.status === '有效'">续签</el-button>
            <el-button type="danger" link @click="handleTerminate(row)" v-if="row.status === '有效'">终止</el-button>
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

    <!-- 新增合同对话框 -->
    <el-dialog v-model="dialogVisible" title="录入合同" width="500px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="客户" prop="customer_id">
          <el-select v-model="form.customer_id" placeholder="请选择客户" style="width: 100%;" filterable>
            <el-option v-for="c in customers" :key="c.id" :label="c.company_name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="合同编号" prop="contract_no">
          <el-input v-model="form.contract_no" />
        </el-form-item>
        <el-form-item label="金额" prop="amount">
          <el-input-number v-model="form.amount" :min="0" :precision="2" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="开始日期" prop="start_date">
          <el-date-picker v-model="form.start_date" type="date" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="结束日期" prop="end_date">
          <el-date-picker v-model="form.end_date" type="date" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <!-- 续签对话框 -->
    <el-dialog v-model="renewDialogVisible" title="合同续签" width="500px">
      <el-form :model="renewForm" :rules="renewRules" ref="renewFormRef" label-width="100px">
        <el-form-item label="原合同编号">
          <el-input :value="currentContract?.contract_no" disabled />
        </el-form-item>
        <el-form-item label="新金额" prop="amount">
          <el-input-number v-model="renewForm.amount" :min="0" :precision="2" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="开始日期" prop="start_date">
          <el-date-picker v-model="renewForm.start_date" type="date" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="结束日期" prop="end_date">
          <el-date-picker v-model="renewForm.end_date" type="date" style="width: 100%;" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="renewDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitRenew">确定续签</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../api'

const loading = ref(false)
const contracts = ref([])
const customers = ref([])
const dialogVisible = ref(false)
const renewDialogVisible = ref(false)
const currentContract = ref(null)
const formRef = ref(null)
const renewFormRef = ref(null)

const searchForm = reactive({ status: '' })
const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

const form = ref({ customer_id: '', contract_no: '', amount: 0, start_date: '', end_date: '' })
const renewForm = ref({ amount: 0, start_date: '', end_date: '' })

const rules = {
  customer_id: [{ required: true, message: '请选择客户', trigger: 'change' }],
  contract_no: [{ required: true, message: '请输入合同编号', trigger: 'blur' }],
  start_date: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  end_date: [{ required: true, message: '请选择结束日期', trigger: 'change' }]
}

const renewRules = {
  start_date: [{ required: true, message: '请选择开始日期', trigger: 'change' }],
  end_date: [{ required: true, message: '请选择结束日期', trigger: 'change' }]
}

const getStatusType = (status) => {
  const types = { '有效': 'success', '已续签': 'info', '已终止': 'danger' }
  return types[status] || 'info'
}

const loadData = async () => {
  loading.value = true
  try {
    const params = { ...searchForm, ...pagination }
    const res = await api.get('/contracts', { params })
    contracts.value = res.list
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
  form.value = { customer_id: '', contract_no: '', amount: 0, start_date: '', end_date: '' }
  dialogVisible.value = true
}

const handleSubmit = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  
  await api.post('/contracts', form.value)
  ElMessage.success('录入成功')
  dialogVisible.value = false
  loadData()
}

const handleRenew = (row) => {
  currentContract.value = row
  renewForm.value = { amount: row.amount, start_date: '', end_date: '' }
  renewDialogVisible.value = true
}

const submitRenew = async () => {
  const valid = await renewFormRef.value.validate().catch(() => false)
  if (!valid) return
  
  await api.post(`/contracts/${currentContract.value.id}/renew`, renewForm.value)
  ElMessage.success('续签成功')
  renewDialogVisible.value = false
  loadData()
}

const handleTerminate = async (row) => {
  await ElMessageBox.confirm('确定要终止该合同吗？', '提示', { type: 'warning' })
  await api.put(`/contracts/${row.id}/terminate`)
  ElMessage.success('合同已终止')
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
