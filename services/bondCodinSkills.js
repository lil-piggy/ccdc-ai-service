/**
 * Bond Codin Skill 库与 Prompt 组合器
 * 将单一 BOND_CODIN_PROMPT 拆分为可组合的 Skill 库，深度驱动复杂审计场景
 */

// ==================== Skill 定义库 ====================
const SKILL_DEFINITIONS = {
  // ---------- 代码审计类 ----------
  'audit-concurrency': {
    name: '并发安全审计',
    category: '代码审计',
    instruction: `【并发安全审计专项】
请重点扫描代码中的并发安全问题：
1. 线程安全：共享变量未加锁、线程不安全的集合（HashMap/ArrayList 非同步使用）、单例模式线程安全
2. 锁竞争：synchronized 使用不当、锁粒度过大/过小、死锁风险（锁顺序不一致）
3. 事务边界：@Transactional 传播行为错误、事务嵌套导致的数据不一致、长事务导致的连接占用
4. 并发工具：CountDownLatch/CyclicBarrier 误用、线程池参数不合理（核心/最大线程数、队列容量）
5. 原子性：复合操作非原子（check-then-act）、i++ 等非原子操作在多线程下的风险

输出要求：每个问题标注文件+行号、风险等级（🔴严重/🟠高危/🟡中危/🟢建议）、根因、修复方案（含修复后代码）。`
  },

  'audit-sql': {
    name: 'SQL 与数据库审计',
    category: '代码审计',
    instruction: `【SQL 与数据库审计专项】
请重点扫描代码中的数据库相关问题：
1. SQL 注入：字符串拼接 SQL、MyBatis \${} 与 #{} 误用、动态 SQL 未转义
2. N+1 查询：循环中执行 SQL、关联查询未批量处理、Lazy Load 导致的 N+1
3. 执行计划：全表扫描、索引缺失（WHERE/ORDER BY/JOIN 字段无索引）、索引失效（函数/隐式转换/前导通配）
4. 事务与锁：长事务、行锁升级为表锁、隔离级别不当（脏读/不可重复读/幻读）
5. 连接管理：连接未关闭、连接池耗尽风险、Statement/ResultSet 泄漏

输出要求：每个问题标注文件+行号、风险等级、根因、修复方案（含优化后 SQL/索引建议）。`
  },

  'audit-transaction': {
    name: '事务与一致性审计',
    category: '代码审计',
    instruction: `【事务与一致性审计专项】
请重点扫描代码中的事务与数据一致性问题：
1. 事务传播：REQUIRED/REQUIRES_NEW/NESTED 误用、自调用导致事务失效、异常被吞导致不回滚
2. 回滚策略：rollbackFor 配置错误、检查异常 vs 非检查异常处理不当
3. 幂等性：重复提交、重试导致的数据重复、分布式环境下的幂等设计缺失
4. 结算一致性：T+0/T+1 数据不一致、跨服务调用的事务边界、补偿机制缺失
5. 分布式事务：跨库操作无全局事务、Saga/TCC 补偿逻辑缺失或错误

输出要求：每个问题标注文件+行号、风险等级、根因、修复方案（含事务配置修正建议）。`
  },

  'audit-resource': {
    name: '资源与内存审计',
    category: '代码审计',
    instruction: `【资源与内存审计专项】
请重点扫描代码中的资源管理问题：
1. 资源泄漏：文件流/连接/会话未关闭（try-with-resources 缺失）、监听器未移除、定时任务未取消
2. 内存溢出：大对象一次性加载（List 全量查询）、缓存无上限、字符串拼接导致的内存膨胀
3. 连接池：数据库连接池参数不合理（最大连接数、超时时间）、连接获取后未释放
4. IO 操作：大文件一次性读入内存、NIO/IO 选择不当、临时文件未清理
5. 线程资源：线程未命名（无法追踪）、线程池未关闭、守护线程设置不当

输出要求：每个问题标注文件+行号、风险等级、根因、修复方案（含资源管理修正建议）。`
  },

  'audit-structure': {
    name: '三层架构合规审计',
    category: '代码审计',
    instruction: `【三层架构合规审计专项】
请基于中债金科企业级战略规划三层架构规范，扫描代码中的架构合规问题：
1. Service 层：是否继承 AbstractBusinessService、doWork/doVerify 是否正确重写、业务逻辑是否越权到 Mapper
2. Logic 层：@Component 注解是否规范、业务逻辑是否与 Service 层职责混淆、是否包含 SQL/DAO 调用
3. Mapper 层：MyBatis DAO 是否只负责数据访问、是否包含业务逻辑、SQL 是否写在 Mapper  XML 而非 Java 代码
4. 分层依赖：Service 是否直接调用 Mapper（应通过 Logic）、Logic 是否被正确注入、循环依赖检测
5. 命名与规范：类名/方法名是否符合企业规范、包结构是否清晰、接口与实现分离

输出要求：每个问题标注文件+行号、风险等级、根因、修复方案（含架构调整建议）。`
  },

  // ---------- 架构评审类 ----------
  'review-layering': {
    name: '分层架构评审',
    category: '架构评审',
    instruction: `【分层架构评审专项】
请从以下维度对代码/架构进行评分与评审：
1. 耦合度：模块间依赖关系、是否存在循环依赖、跨层调用是否规范
2. 扩展性：新增业务功能的接入成本、接口抽象是否合理、是否便于插拔式扩展
3. 可维护性：代码可读性、注释完整性、命名规范性、包结构清晰度
4. 金融合规：审计留痕是否完整、数据安全是否达标、幂等性是否覆盖关键路径

输出要求：每个维度给出 1-5 分评分 + 具体扣分点 + 改进建议（含架构调整方案）。`
  },

  'review-ddd': {
    name: 'DDD 限界上下文评审',
    category: '架构评审',
    instruction: `【DDD 限界上下文评审专项】
请基于领域驱动设计（DDD）原则，评审代码的领域划分与模型设计：
1. 限界上下文：业务领域是否清晰、上下文边界是否合理、是否存在上下文交叉污染
2. 领域模型：实体/值对象/聚合根设计是否合理、领域服务与应用服务职责是否清晰
3. 通用语言：类名/方法名是否反映业务概念、是否存在技术导向命名（如 XxxManager/XxxHelper）
4. 依赖方向：领域层是否依赖基础设施层、应用层是否只负责流程编排、领域逻辑是否内聚
5. 拆分建议：按领域给出微服务拆分粒度建议（按聚合/按子域/按限界上下文）

输出要求：限界上下文图（Mermaid）、领域模型评审意见、拆分建议与迁移路径。`
  },

  'review-microservice': {
    name: '微服务拆分评审',
    category: '架构评审',
    instruction: `【微服务拆分评审专项】
请评审现有单体架构的微服务拆分方案：
1. 拆分粒度：按业务领域/按功能模块/按数据所有权，给出明确的拆分边界建议
2. 服务边界：每个服务的职责范围、输入输出接口、数据所有权（哪个服务拥有哪张表）
3. 依赖关系：服务间调用关系（同步/异步）、是否存在循环依赖、服务治理需求
4. 数据一致性：跨服务事务处理（Saga/TCC/最终一致）、数据同步策略（CDC/MQ）
5. 迁移路径：绞杀者模式/并行运行/直接替换/蓝绿发布的选择与实施步骤

输出要求：现状架构图 → 目标架构图（Mermaid）→ 迁移路线图（分阶段实施计划）。`
  },

  // ---------- 性能优化类 ----------
  'perf-jvm': {
    name: 'JVM 性能优化',
    category: '性能优化',
    instruction: `【JVM 性能优化专项】
请针对代码中的 JVM 性能问题给出优化方案：
1. 内存管理：堆内存设置（Xms/Xmx）、新生代/老年代比例、大对象直接进入老年代的风险
2. GC 调优：GC 算法选择（G1/CMS/Parallel）、Full GC 频率分析、内存泄漏排查思路
3. 线程管理：线程池参数优化（核心/最大线程数、队列类型、拒绝策略）、线程命名与追踪
4. 类加载：类加载器冲突、静态变量内存占用、单例模式内存泄漏
5. 性能指标：给出优化前后的预期指标对比（QPS/RT/CPU/内存）

输出要求：当前瓶颈量化分析 → JVM 参数优化建议 → 代码级优化方案 → 预期指标对比。`
  },

  'perf-sql': {
    name: 'SQL 性能优化',
    category: '性能优化',
    instruction: `【SQL 性能优化专项】
请针对代码中的 SQL 性能问题给出优化方案：
1. 执行计划：全表扫描、索引缺失、索引失效（函数/隐式转换/前导通配符）
2. 索引优化：复合索引设计（最左前缀）、覆盖索引、索引下推、避免回表
3. 查询重写：子查询优化（IN vs EXISTS）、JOIN 顺序优化、避免 SELECT *
4. 批量操作：批量插入/更新、分页查询优化（延迟关联/书签分页）、游标 vs 分页
5. 慢查询治理：慢查询识别（执行时间阈值）、执行计划分析（EXPLAIN）、SQL 审核规范

输出要求：慢查询分析 → 索引优化建议 → SQL 重写方案 → 执行计划前后对比。`
  },

  'perf-cache': {
    name: '缓存策略优化',
    category: '性能优化',
    instruction: `【缓存策略优化专项】
请针对代码中的缓存使用给出优化方案：
1. 多级缓存：本地缓存（Caffeine/Guava）+ 分布式缓存（Redis）的分层设计、缓存同步策略
2. 缓存穿透：空值缓存、布隆过滤器、参数校验与限流
3. 缓存雪崩：缓存预热、过期时间随机化、互斥锁/逻辑过期
4. 缓存击穿：热点数据永不过期、互斥重建、后台刷新
5. 缓存一致性：Cache Aside/Read Through/Write Through 模式选择、延迟双删、订阅 binlog 同步

输出要求：缓存现状分析 → 多级缓存设计方案 → 穿透/雪崩/击穿防护策略 → 一致性保障方案。`
  },

  'perf-async': {
    name: '异步化改造优化',
    category: '性能优化',
    instruction: `【异步化改造优化专项】
请针对代码中的同步阻塞点给出异步化改造方案：
1. 异步识别：慢 IO 调用（数据库/HTTP/文件）、长事务处理、批量数据处理
2. 异步方案：@Async 注解、线程池异步、CompletableFuture 编排、消息队列（RocketMQ/Kafka）
3. 线程池优化：线程池参数（核心/最大线程数、队列容量、拒绝策略）、线程命名与监控
4. 事件驱动：领域事件发布/订阅、事件溯源、CQRS 读写分离
5. 结果保障：异步结果回调、超时控制、失败重试与补偿、幂等性保障

输出要求：同步阻塞点分析 → 异步化改造方案（含代码示例）→ 线程池配置建议 → 结果保障机制。`
  },

  // ---------- 分布式改造类 ----------
  'dist-saga': {
    name: 'Saga 分布式事务改造',
    category: '分布式改造',
    instruction: `【Saga 分布式事务改造专项】
请针对跨服务事务场景给出 Saga 分布式事务方案：
1. 事务拆分：将大事务拆分为多个本地事务（每个服务一个本地事务）
2. 补偿机制：每个本地事务的补偿操作（冲正/回滚）、补偿顺序与幂等性
3. 状态机设计：Saga 状态机（正向流程 + 补偿流程）、状态持久化与恢复
4. 最终一致性：对账机制、定时任务补偿、人工干预接口
5. 框架选型：Seata Saga/自研状态机/事件驱动（消息表+本地消息表）

输出要求：事务拆分方案 → 补偿机制设计 → 状态机图（Mermaid）→ 最终一致性保障方案。`
  },

  'dist-ddd': {
    name: 'DDD 分布式拆分改造',
    category: '分布式改造',
    instruction: `【DDD 分布式拆分改造专项】
请基于 DDD 原则给出单体到分布式的拆分方案：
1. 限界上下文划分：按业务领域/子域/聚合根拆分服务边界
2. 数据所有权：每个服务拥有的数据表与字段、跨服务数据访问方式（API/事件/CDC）
3. 服务间通信：同步（Feign/REST）vs 异步（MQ/事件）、调用链路与依赖关系
4. 迁移策略：绞杀者模式（先拆分哪些服务）、并行运行（新旧系统共存期）、数据迁移与同步
5. 治理需求：服务注册发现、配置中心、熔断降级、链路追踪、监控告警

输出要求：限界上下文图 → 服务边界定义 → 通信方式选择 → 迁移路线图（分阶段）。`
  },

  'dist-k8s': {
    name: 'K8s 云原生改造',
    category: '分布式改造',
    instruction: `【K8s 云原生改造专项】
请针对现有系统给出 K8s 云原生改造方案：
1. 容器化：Dockerfile 编写、镜像分层优化、多阶段构建、镜像安全扫描
2. 服务编排：K8s Deployment/Service/Ingress 配置、健康检查（liveness/readiness）、资源限制（requests/limits）
3. 配置管理：ConfigMap/Secret、配置中心（Apollo/Nacos）、环境变量注入
4. 服务网格：Istio 接入、流量管理（金丝雀/蓝绿）、熔断限流、链路追踪（Jaeger/SkyWalking）
5. 可观测性：Prometheus 监控、ELK 日志、告警规则、SLO/SLA 指标定义

输出要求：容器化方案 → K8s 编排配置 → 服务网格接入 → 可观测性建设方案。`
  },

  'dist-migration': {
    name: '系统迁移路径规划',
    category: '分布式改造',
    instruction: `【系统迁移路径规划专项】
请针对系统升级/重构给出迁移路径规划：
1. 迁移模式选择：绞杀者模式（逐步替换）、并行运行（新旧共存）、直接替换（停机切换）、蓝绿发布（无缝切换）
2. 阶段划分：按业务优先级划分迁移阶段（先非核心后核心）、每个阶段的范围与目标
3. 数据迁移：数据同步策略（CDC/双写/批量导入）、数据一致性校验、回滚方案
4. 风险控制：灰度发布策略、流量切换比例、监控指标与回滚触发条件
5. 验收标准：每个阶段的验收指标（功能/性能/稳定性）、上线检查清单

输出要求：迁移模式选择 → 分阶段实施计划 → 数据迁移与校验 → 风险控制与回滚方案。`
  }
};

// ==================== Prompt 组合器 ====================

/**
 * 根据选择的 Skill 组合生成增强 Prompt
 * @param {Array<string>} selectedSkills - 选择的 skill key 列表
 * @param {string} basePrompt - 基础 BOND_CODIN_PROMPT
 * @param {Object} options - 附加选项（如输出格式、语言等）
 * @returns {string} 组合后的完整 Prompt
 */
function buildSkillPrompt(selectedSkills, basePrompt, options = {}) {
  if (!selectedSkills || selectedSkills.length === 0) {
    return basePrompt;
  }

  const validSkills = selectedSkills.filter(key => SKILL_DEFINITIONS[key]);
  if (validSkills.length === 0) {
    return basePrompt;
  }

  // 按类别分组
  const grouped = {};
  validSkills.forEach(key => {
    const skill = SKILL_DEFINITIONS[key];
    const cat = skill.category;
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(skill);
  });

  // 构建 Skill 指令
  let skillInstructions = '\n\n【本次专项分析任务】\n';
  Object.entries(grouped).forEach(([category, skills]) => {
    skillInstructions += `\n=== ${category} ===\n`;
    skills.forEach(skill => {
      skillInstructions += `\n${skill.instruction}\n`;
    });
  });

  // 输出格式约束
  skillInstructions += `\n【输出格式要求】
请严格按照以下 JSON 结构返回分析结果（不要包含其他解释性文字）：
{
  "risks": [
    {
      "level": "🔴严重 | 🟠高危 | 🟡中危 | 🟢建议",
      "file": "文件名.java",
      "line": 行号,
      "title": "问题标题",
      "rootCause": "根因分析",
      "fixSuggestion": "修复建议（含修复后代码）",
      "archImpact": "架构影响分析"
    }
  ],
  "fixedCode": "修复后的完整代码（如有）",
  "mermaidDiagram": "架构图 Mermaid 代码（如适用）",
  "summary": "审计总结（200字以内）"
}`;

  return basePrompt + skillInstructions;
}

/**
 * 获取所有可用的 Skill 列表（供前端选择）
 * @returns {Array<{key, name, category}>}
 */
function getAvailableSkills() {
  return Object.entries(SKILL_DEFINITIONS).map(([key, skill]) => ({
    key,
    name: skill.name,
    category: skill.category
  }));
}

module.exports = {
  SKILL_DEFINITIONS,
  buildSkillPrompt,
  getAvailableSkills
};
