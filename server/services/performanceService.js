const os = require('os');
const { performance } = require('perf_hooks');

class PerformanceService {
  constructor() {
    this.metrics = {
      requests: {
        total: 0,
        success: 0,
        errors: 0,
        averageResponseTime: 0,
        responseTimes: []
      },
      memory: {
        heapUsed: 0,
        heapTotal: 0,
        external: 0,
        rss: 0
      },
      cpu: {
        usage: 0,
        loadAverage: []
      },
      database: {
        queries: 0,
        averageQueryTime: 0,
        queryTimes: [],
        connections: 0
      },
      cache: {
        hits: 0,
        misses: 0,
        hitRate: 0
      }
    };

    this.startTime = Date.now();
    this.initializeMonitoring();
  }

  initializeMonitoring() {
    // Collect system metrics every 30 seconds
    setInterval(() => {
      this.collectSystemMetrics();
    }, 30000);

    // Clean old response times every 5 minutes
    setInterval(() => {
      this.cleanupMetrics();
    }, 5 * 60 * 1000);
  }

  // ===== REQUEST MONITORING =====

  trackRequest(req, res, startTime) {
    const endTime = performance.now();
    const responseTime = endTime - startTime;

    this.metrics.requests.total++;
    this.metrics.requests.responseTimes.push(responseTime);

    if (res.statusCode >= 200 && res.statusCode < 400) {
      this.metrics.requests.success++;
    } else {
      this.metrics.requests.errors++;
    }

    // Update average response time
    this.updateAverageResponseTime();

    // Log slow requests
    if (responseTime > 1000) {
      console.warn(`🐌 Slow request detected: ${req.method} ${req.url} - ${responseTime.toFixed(2)}ms`);
    }

    return {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      responseTime: Math.round(responseTime),
      userAgent: req.get('User-Agent'),
      ip: req.ip
    };
  }

  updateAverageResponseTime() {
    const times = this.metrics.requests.responseTimes;
    if (times.length > 0) {
      const sum = times.reduce((a, b) => a + b, 0);
      this.metrics.requests.averageResponseTime = sum / times.length;
    }
  }

  // Express middleware for request tracking
  middleware() {
    return (req, res, next) => {
      const startTime = performance.now();
      
      // Override res.end to capture metrics
      const originalEnd = res.end;
      res.end = function(...args) {
        performanceService.trackRequest(req, res, startTime);
        originalEnd.apply(this, args);
      };

      next();
    };
  }

  // ===== SYSTEM METRICS =====

  collectSystemMetrics() {
    // Memory usage
    const memUsage = process.memoryUsage();
    this.metrics.memory = {
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024), // MB
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024), // MB
      external: Math.round(memUsage.external / 1024 / 1024), // MB
      rss: Math.round(memUsage.rss / 1024 / 1024) // MB
    };

    // CPU load average
    this.metrics.cpu.loadAverage = os.loadavg();

    // Calculate CPU usage percentage
    this.calculateCpuUsage();
  }

  calculateCpuUsage() {
    const cpus = os.cpus();
    let totalIdle = 0;
    let totalTick = 0;

    cpus.forEach(cpu => {
      for (let type in cpu.times) {
        totalTick += cpu.times[type];
      }
      totalIdle += cpu.times.idle;
    });

    const idle = totalIdle / cpus.length;
    const total = totalTick / cpus.length;
    const usage = 100 - ~~(100 * idle / total);

    this.metrics.cpu.usage = usage;
  }

  // ===== DATABASE MONITORING =====

  trackDatabaseQuery(queryTime) {
    this.metrics.database.queries++;
    this.metrics.database.queryTimes.push(queryTime);

    // Update average query time
    const times = this.metrics.database.queryTimes;
    if (times.length > 0) {
      const sum = times.reduce((a, b) => a + b, 0);
      this.metrics.database.averageQueryTime = sum / times.length;
    }

    // Log slow queries
    if (queryTime > 100) {
      console.warn(`🐌 Slow database query detected: ${queryTime.toFixed(2)}ms`);
    }
  }

  updateDatabaseConnections(count) {
    this.metrics.database.connections = count;
  }

  // ===== CACHE MONITORING =====

  trackCacheHit() {
    this.metrics.cache.hits++;
    this.updateCacheHitRate();
  }

  trackCacheMiss() {
    this.metrics.cache.misses++;
    this.updateCacheHitRate();
  }

  updateCacheHitRate() {
    const total = this.metrics.cache.hits + this.metrics.cache.misses;
    if (total > 0) {
      this.metrics.cache.hitRate = (this.metrics.cache.hits / total) * 100;
    }
  }

  // ===== PERFORMANCE ALERTS =====

  checkPerformanceAlerts() {
    const alerts = [];

    // High response time
    if (this.metrics.requests.averageResponseTime > 1000) {
      alerts.push({
        type: 'HIGH_RESPONSE_TIME',
        message: `Average response time is ${this.metrics.requests.averageResponseTime.toFixed(2)}ms`,
        severity: 'warning'
      });
    }

    // High error rate
    const errorRate = (this.metrics.requests.errors / this.metrics.requests.total) * 100;
    if (errorRate > 5) {
      alerts.push({
        type: 'HIGH_ERROR_RATE',
        message: `Error rate is ${errorRate.toFixed(2)}%`,
        severity: 'error'
      });
    }

    // High memory usage
    if (this.metrics.memory.heapUsed > 512) { // 512MB
      alerts.push({
        type: 'HIGH_MEMORY_USAGE',
        message: `Heap memory usage is ${this.metrics.memory.heapUsed}MB`,
        severity: 'warning'
      });
    }

    // High CPU usage
    if (this.metrics.cpu.usage > 80) {
      alerts.push({
        type: 'HIGH_CPU_USAGE',
        message: `CPU usage is ${this.metrics.cpu.usage}%`,
        severity: 'warning'
      });
    }

    // Low cache hit rate
    if (this.metrics.cache.hitRate < 70 && this.metrics.cache.hits + this.metrics.cache.misses > 100) {
      alerts.push({
        type: 'LOW_CACHE_HIT_RATE',
        message: `Cache hit rate is ${this.metrics.cache.hitRate.toFixed(2)}%`,
        severity: 'info'
      });
    }

    return alerts;
  }

  // ===== PERFORMANCE OPTIMIZATION SUGGESTIONS =====

  getOptimizationSuggestions() {
    const suggestions = [];

    // Response time optimization
    if (this.metrics.requests.averageResponseTime > 500) {
      suggestions.push({
        category: 'response_time',
        suggestion: 'Consider implementing response caching or optimizing database queries',
        impact: 'high'
      });
    }

    // Memory optimization
    if (this.metrics.memory.heapUsed > 256) {
      suggestions.push({
        category: 'memory',
        suggestion: 'Monitor memory leaks and implement garbage collection optimization',
        impact: 'medium'
      });
    }

    // Cache optimization
    if (this.metrics.cache.hitRate < 80) {
      suggestions.push({
        category: 'cache',
        suggestion: 'Increase cache TTL for frequently accessed data or implement cache warming',
        impact: 'high'
      });
    }

    // Database optimization
    if (this.metrics.database.averageQueryTime > 50) {
      suggestions.push({
        category: 'database',
        suggestion: 'Add database indexes or optimize slow queries',
        impact: 'high'
      });
    }

    return suggestions;
  }

  // ===== CLEANUP =====

  cleanupMetrics() {
    // Keep only last 1000 response times
    if (this.metrics.requests.responseTimes.length > 1000) {
      this.metrics.requests.responseTimes = this.metrics.requests.responseTimes.slice(-1000);
      this.updateAverageResponseTime();
    }

    // Keep only last 1000 query times
    if (this.metrics.database.queryTimes.length > 1000) {
      this.metrics.database.queryTimes = this.metrics.database.queryTimes.slice(-1000);
      const times = this.metrics.database.queryTimes;
      if (times.length > 0) {
        const sum = times.reduce((a, b) => a + b, 0);
        this.metrics.database.averageQueryTime = sum / times.length;
      }
    }
  }

  // ===== REPORTING =====

  getMetrics() {
    return {
      ...this.metrics,
      uptime: Date.now() - this.startTime,
      timestamp: new Date().toISOString()
    };
  }

  getHealthStatus() {
    const alerts = this.checkPerformanceAlerts();
    const hasErrors = alerts.some(alert => alert.severity === 'error');
    const hasWarnings = alerts.some(alert => alert.severity === 'warning');

    let status = 'healthy';
    if (hasErrors) {
      status = 'unhealthy';
    } else if (hasWarnings) {
      status = 'degraded';
    }

    return {
      status,
      uptime: Date.now() - this.startTime,
      alerts,
      suggestions: this.getOptimizationSuggestions(),
      metrics: this.getMetrics()
    };
  }

  generateReport() {
    const metrics = this.getMetrics();
    const alerts = this.checkPerformanceAlerts();
    const suggestions = this.getOptimizationSuggestions();

    return {
      timestamp: new Date().toISOString(),
      uptime: metrics.uptime,
      summary: {
        totalRequests: metrics.requests.total,
        successRate: ((metrics.requests.success / metrics.requests.total) * 100).toFixed(2) + '%',
        averageResponseTime: metrics.requests.averageResponseTime.toFixed(2) + 'ms',
        memoryUsage: metrics.memory.heapUsed + 'MB',
        cpuUsage: metrics.cpu.usage + '%',
        cacheHitRate: metrics.cache.hitRate.toFixed(2) + '%'
      },
      details: metrics,
      alerts,
      suggestions
    };
  }

  // ===== BENCHMARK UTILITIES =====

  benchmark(name, fn) {
    return async (...args) => {
      const startTime = performance.now();
      try {
        const result = await fn(...args);
        const endTime = performance.now();
        const duration = endTime - startTime;
        
        console.log(`⚡ Benchmark [${name}]: ${duration.toFixed(2)}ms`);
        
        return result;
      } catch (error) {
        const endTime = performance.now();
        const duration = endTime - startTime;
        
        console.log(`❌ Benchmark [${name}] failed: ${duration.toFixed(2)}ms - ${error.message}`);
        
        throw error;
      }
    };
  }

  // Profile memory usage
  profileMemory() {
    if (global.gc) {
      global.gc();
    }
    
    const memBefore = process.memoryUsage();
    
    return {
      before: memBefore,
      measure: () => {
        if (global.gc) {
          global.gc();
        }
        const memAfter = process.memoryUsage();
        
        return {
          before: memBefore,
          after: memAfter,
          diff: {
            heapUsed: memAfter.heapUsed - memBefore.heapUsed,
            heapTotal: memAfter.heapTotal - memBefore.heapTotal,
            external: memAfter.external - memBefore.external,
            rss: memAfter.rss - memBefore.rss
          }
        };
      }
    };
  }
}

// Export singleton instance
const performanceService = new PerformanceService();
module.exports = performanceService;



