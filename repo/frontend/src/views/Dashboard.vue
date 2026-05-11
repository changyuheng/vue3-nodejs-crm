<template>
  <div class="dashboard" v-loading="loading">
    <el-row :gutter="20">
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon" style="background: #409eff;">
            <el-icon><User /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.customer?.total || 0 }}</div>
            <div class="stat-label">客户总数</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon" style="background: #67c23a;">
            <el-icon><ChatDotRound /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.follow?.total || 0 }}</div>
            <div class="stat-label">跟进记录</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon" style="background: #e6a23c;">
            <el-icon><TrendCharts /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.opportunity?.total || 0 }}</div>
            <div class="stat-label">商机数量</div>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-icon" style="background: #f56c6c;">
            <el-icon><Document /></el-icon>
          </div>
          <div class="stat-info">
            <div class="stat-value">{{ stats.contract?.total || 0 }}</div>
            <div class="stat-label">有效合同</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top: 20px;">
      <el-col :span="12">
        <el-card shadow="hover">
          <template #header><span>客户行业分布</span></template>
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
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import api from '../api'

const loading = ref(false)
const stats = ref({})
const ranking = ref([])
const industryChart = ref(null)
const categoryChart = ref(null)

const loadData = async () => {
  loading.value = true
  try {
    const [overviewRes, industryRes, categoryRes, rankingRes] = await Promise.all([
      api.get('/statistics/overview').catch(() => ({ customer: { total: 0 }, follow: { total: 0 }, opportunity: { total: 0 }, contract: { total: 0 } })),
      api.get('/statistics/by-industry').catch(() => []),
      api.get('/statistics/by-category').catch(() => []),
      api.get('/statistics/sales-ranking').catch(() => [])
    ])
    
    stats.value = overviewRes || {}
    ranking.value = rankingRes || []
    
    await nextTick()
    renderSimpleChart(industryChart.value, industryRes || [], 'industry', 'customer_count')
    renderSimpleChart(categoryChart.value, categoryRes || [], 'category_name', 'customer_count')
  } catch (error) {
    console.error('Dashboard加载失败:', error)
  } finally {
    loading.value = false
  }
}

const renderSimpleChart = (container, data, labelKey, valueKey) => {
  if (!container) return
  if (!data || !data.length) {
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

onMounted(loadData)
</script>

<style scoped>
.stat-card {
  display: flex;
  align-items: center;
}

.stat-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  width: 100%;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 15px;
}

.stat-icon .el-icon {
  font-size: 28px;
  color: #fff;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: #333;
}

.stat-label {
  font-size: 14px;
  color: #999;
  margin-top: 5px;
}
</style>
