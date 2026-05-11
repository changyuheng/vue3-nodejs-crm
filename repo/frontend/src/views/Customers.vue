<template>
  <div class="customers-page">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>客户档案管理</span>
          <el-button type="primary" @click="handleAdd">
            <el-icon><Plus /></el-icon>新增客户
          </el-button>
        </div>
      </template>
      
      <!-- 搜索栏 -->
      <el-form :inline="true" :model="searchForm" class="search-form">
        <el-form-item label="关键词">
          <el-input v-model="searchForm.keyword" placeholder="公司名称/联系人/电话" clearable @keyup.enter="loadData" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="searchForm.category_id" placeholder="全部" clearable>
            <el-option v-for="cat in categories" :key="cat.id" :label="cat.name" :value="cat.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="searchForm.status" placeholder="全部" clearable>
            <el-option label="潜在客户" value="潜在客户" />
            <el-option label="意向客户" value="意向客户" />
            <el-option label="成交客户" value="成交客户" />
            <el-option label="已流失" value="已流失" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">搜索</el-button>
          <el-button @click="resetSearch">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="customers" stripe v-loading="loading">
        <el-table-column prop="company_name" label="公司名称" min-width="150" />
        <el-table-column prop="contact_person" label="联系人" width="100" />
        <el-table-column prop="phone" label="电话" width="130" />
        <el-table-column prop="industry" label="行业" width="100" />
        <el-table-column prop="category_name" label="分类" width="100" />
        <el-table-column prop="cooperation_status" label="合作状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.cooperation_status)">{{ row.cooperation_status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="follow_progress" label="跟进进度" width="100" />
        <el-table-column prop="sales_name" label="业务员" width="100" />
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
            <el-button type="success" link @click="handleFollow(row)">跟进</el-button>
            <el-button type="danger" link @click="handleDelete(row)" v-if="userStore.user?.role !== 'sales'">删除</el-button>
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

    <!-- 新增/编辑对话框 -->
    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑客户' : '新增客户'" width="600px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="公司名称" prop="company_name">
              <el-input v-model="form.company_name" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="联系人" prop="contact_person">
              <el-input v-model="form.contact_person" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="电话" prop="phone">
              <el-input v-model="form.phone" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="行业" prop="industry">
              <el-input v-model="form.industry" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="客户分类" prop="category_id">
              <el-select v-model="form.category_id" placeholder="请选择" style="width: 100%;">
                <el-option v-for="cat in categories" :key="cat.id" :label="cat.name" :value="cat.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="合作状态" prop="cooperation_status">
              <el-select v-model="form.cooperation_status" style="width: 100%;">
                <el-option label="潜在客户" value="潜在客户" />
                <el-option label="意向客户" value="意向客户" />
                <el-option label="成交客户" value="成交客户" />
                <el-option label="已流失" value="已流失" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="跟进进度" prop="follow_progress">
              <el-select v-model="form.follow_progress" style="width: 100%;">
                <el-option label="初步接触" value="初步接触" />
                <el-option label="需求确认" value="需求确认" />
                <el-option label="跟进中" value="跟进中" />
                <el-option label="商务谈判" value="商务谈判" />
                <el-option label="已成交" value="已成交" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="负责业务员" prop="sales_id">
              <el-select v-model="form.sales_id" placeholder="请选择" style="width: 100%;">
                <el-option v-for="user in salesUsers" :key="user.id" :label="user.name" :value="user.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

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
import { ref, reactive, onMounted } from 'vue'
import { useUserStore } from '../store/user'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '../api'

const userStore = useUserStore()
const loading = ref(false)
const customers = ref([])
const categories = ref([])
const salesUsers = ref([])
const dialogVisible = ref(false)
const followDialogVisible = ref(false)
const isEdit = ref(false)
const formRef = ref(null)
const followFormRef = ref(null)
const currentCustomer = ref(null)

const searchForm = reactive({ keyword: '', category_id: '', status: '' })
const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

const form = ref({
  company_name: '',
  contact_person: '',
  phone: '',
  industry: '',
  category_id: '',
  cooperation_status: '潜在客户',
  follow_progress: '初步接触',
  sales_id: ''
})

const followForm = ref({
  customer_id: '',
  follow_method: '',
  content: '',
  next_visit_date: ''
})

const rules = {
  company_name: [{ required: true, message: '请输入公司名称', trigger: 'blur' }]
}

const followRules = {
  follow_method: [{ required: true, message: '请选择跟进方式', trigger: 'change' }],
  content: [{ required: true, message: '请输入沟通内容', trigger: 'blur' }]
}

const getStatusType = (status) => {
  const types = { '潜在客户': 'info', '意向客户': 'warning', '成交客户': 'success', '已流失': 'danger' }
  return types[status] || 'info'
}

const loadData = async () => {
  loading.value = true
  try {
    const params = { ...searchForm, ...pagination }
    const res = await api.get('/customers', { params })
    customers.value = res.list
    pagination.total = res.total
  } finally {
    loading.value = false
  }
}

const loadCategories = async () => {
  categories.value = await api.get('/categories')
}

const loadSalesUsers = async () => {
  const res = await api.get('/auth/users')
  salesUsers.value = res.filter(u => u.role !== 'admin' && u.status === 1)
}

const resetSearch = () => {
  Object.assign(searchForm, { keyword: '', category_id: '', status: '' })
  pagination.page = 1
  loadData()
}

const handleAdd = () => {
  isEdit.value = false
  form.value = {
    company_name: '',
    contact_person: '',
    phone: '',
    industry: '',
    category_id: '',
    cooperation_status: '潜在客户',
    follow_progress: '初步接触',
    sales_id: userStore.user?.id
  }
  dialogVisible.value = true
}

const handleEdit = (row) => {
  isEdit.value = true
  form.value = { ...row }
  dialogVisible.value = true
}

const handleDelete = async (row) => {
  await ElMessageBox.confirm('确定要删除该客户吗？', '提示', { type: 'warning' })
  await api.delete(`/customers/${row.id}`)
  ElMessage.success('删除成功')
  loadData()
}

const handleSubmit = async () => {
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return
  
  if (isEdit.value) {
    await api.put(`/customers/${form.value.id}`, form.value)
  } else {
    await api.post('/customers', form.value)
  }
  
  ElMessage.success('操作成功')
  dialogVisible.value = false
  loadData()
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
  loadCategories()
  loadSalesUsers()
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
