<template>
  <div class="follows-page">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>跟进记录</span>
        </div>
      </template>
      
      <el-form :inline="true" :model="searchForm" class="search-form">
        <el-form-item label="客户">
          <el-input v-model="searchForm.customer_id" placeholder="客户ID" clearable />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadData">搜索</el-button>
          <el-button @click="resetSearch">重置</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="follows" stripe v-loading="loading">
        <el-table-column prop="company_name" label="客户名称" min-width="150" />
        <el-table-column prop="follow_method" label="跟进方式" width="100" />
        <el-table-column prop="content" label="沟通内容" min-width="200" show-overflow-tooltip />
        <el-table-column prop="next_visit_date" label="计划回访" width="120" />
        <el-table-column prop="sales_name" label="业务员" width="100" />
        <el-table-column prop="created_at" label="跟进时间" width="160">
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
          :page-sizes="[10, 20, 50, 100]"
          layout="total, sizes, prev, pager, next"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import api from '../api'

const loading = ref(false)
const follows = ref([])
const searchForm = reactive({ customer_id: '' })
const pagination = reactive({ page: 1, pageSize: 20, total: 0 })

const formatDate = (date) => {
  if (!date) return ''
  return new Date(date).toLocaleString('zh-CN')
}

const loadData = async () => {
  loading.value = true
  try {
    const params = { ...searchForm, ...pagination }
    const res = await api.get('/follows', { params })
    follows.value = res.list
    pagination.total = res.total
  } finally {
    loading.value = false
  }
}

const resetSearch = () => {
  searchForm.customer_id = ''
  pagination.page = 1
  loadData()
}

onMounted(loadData)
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
