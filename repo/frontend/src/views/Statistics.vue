<template>
  <div class="statistics-page">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span>数据统计</span>
          <div>
            <el-date-picker
              v-model="dateRange"
              type="daterange"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              @change="loadAllData"
            />
            <el-button type="success" @click="handleExport('customers')" style="margin-left: 10px;">导出客户</el-button>
            <el-button type="success" @click="handleExport('follows')">导出跟进</el-button>
            <el-button type="success" @click="handleExport('contracts')">导出合同</el-button>
          </div>
        </div>
      </template>
      
      <el-row :gutter="20">
        <el-col :span="12">
          <el-card shadow="hover">
            <template #header><span>行业分布统计</span></template>
            <div ref="industryChart" style="height: 300px;"></div>
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card shadow="hover">
            <template #header><span>客户类型分布</span></template>
            <div ref="categoryChart" style="height: 300px;"></div>
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="20" style="margin-top: 20px;">
        <el-col :span="24">
          <el-card shadow="hover">
            <template #header><span>业务员业绩排行</span></template>
            <el-table :data="ranking" stripe>
              <el-table-column type="index" label="排名" width="80" />
              <el-table-column prop="name" label="姓名" />
              <el-table-column prop="department" label="部门" />
              <el-table-column prop="customer_count" label="负责客户数" />
              <el-table-column prop="follow_count" label="跟进次数" />
              <el-table-column prop="deal_count" label="成交客户数" />
              <el-table-column label="转化率" width="120">
                <template #default="{ row }">
                  {{ row.customer_count > 0 ? ((row.deal_count / row.customer_count) * 100).toFixed(1) + '%' : '0%' }}
                </template>
              </el-table-column>
            </el-table>
          </el-card>
        </el-col>
      </el-row>

      <el-row :gutter="20" style="margin-top: 20px;">
        <el-col :span="24">
          <el-card shadow="hover">
            <template #header><span>跟进趋势</span></template>
            <div ref="followTrendChart" style="height: 300px;"></div>
          </el-card>
        </el-col>
      </el-row>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import api from '../api'

const dateRange = ref([])
const industryChart = ref(null)
const categoryChart = ref(null)
const followTrendChart = ref(null)
const ranking = ref([])

const loadAllData = async () => {
  const params = {}
  if (dateRange.value && dateRange.value.length === 2) {
    params.start_date = dateRange.value[0].toISOString().split('T')[0]
    params.end_date = dateRange.value[1].toISOString().split('T')[0]
  }

  const [industryRes, categoryRes, rankingRes, trendRes] = await Promise.all([
    api.get('/statistics/by-industry', { params }),
    api.get('/statistics/by-category', { params }),
    api.get('/statistics/sales-ranking', { params }),
    api.get('/statistics/follow-stats', { params })
  ])

  ranking.value = rankingRes
  renderSimpleChart(industryChart.value, industryRes, 'industry', 'customer_count')
  renderSimpleChart(categoryChart.value, categoryRes, 'category_name', 'customer_count')
  renderTrendChart(followTrendChart.value, trendRes)
}

const renderSimpleChart = (container, data, labelKey, valueKey) => {
  if (!container) return
  if (!data.length) {
    container.innerHTML = '<div style="text-align: center; color: #999; padding: 50px;">暂无数据</div>'
    return
  }
  
  const maxValue = Math.max(...data.map(d => d[valueKey] || 0))
  let html = '<div style="padding: 10px;">'
  
  data.forEach(item => {
    const width = maxValue > 0 ? ((item[valueKey] || 0) / maxValue * 100) : 0
    html += `
      <div style="margin-bottom: 15px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
          <span>${item[labelKey] || '未知'}</span>
          <span>${item[valueKey] || 0}</span>
        </div>
        <div style="background: #f0f0f0; border-radius: 4px; height: 20px;">
          <div style="background: linear-gradient(90deg, #409eff, #67c23a); height: 100%; border-radius: 4px; width: ${width}%;"></div>
        </div>
      </div>
    `
  })
  
  html += '</div>'
  container.innerHTML = html
}

const renderTrendChart = (container, data) => {
  if (!container) return
  if (!data.length) {
    container.innerHTML = '<div style="text-align: center; color: #999; padding: 50px;">暂无数据</div>'
    return
  }
  
  const maxValue = Math.max(...data.map(d => d.count || 0))
  let html = '<div style="padding: 10px;">'
  
  data.slice(-15).forEach(item => {
    const width = maxValue > 0 ? ((item.count || 0) / maxValue * 100) : 0
    html += `
      <div style="margin-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 3px;">
          <span style="font-size: 12px;">${item.date}</span>
          <span style="font-size: 12px;">${item.count}</span>
        </div>
        <div style="background: #f0f0f0; border-radius: 4px; height: 12px;">
          <div style="background: #409eff; height: 100%; border-radius: 4px; width: ${width}%;"></div>
        </div>
      </div>
    `
  })
  
  html += '</div>'
  container.innerHTML = html
}

const handleExport = async (type) => {
  try {
    const response = await fetch(`/api/statistics/export?type=${type}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
    const blob = await response.blob()
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${type}_${Date.now()}.xlsx`
    a.click()
    window.URL.revokeObjectURL(url)
    ElMessage.success('导出成功')
  } catch (error) {
    ElMessage.error('导出失败')
  }
}

onMounted(loadAllData)
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
