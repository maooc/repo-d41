import type { FormSchema, DraftData } from './types';

export const v1Schema: FormSchema = {
  version: '1.0.0',
  name: '用户注册表单',
  description: 'v1 版本的用户注册表单',
  fields: [
    {
      id: 'field_001',
      name: 'username',
      label: '用户名',
      type: 'text',
      placeholder: '请输入用户名',
      rules: [
        { required: true, message: '用户名不能为空' },
        { minLength: 2, maxLength: 20, message: '用户名长度需在 2-20 个字符之间' }
      ],
      description: '用户唯一标识符'
    },
    {
      id: 'field_002',
      name: 'email',
      label: '邮箱',
      type: 'text',
      placeholder: '请输入邮箱地址',
      rules: [
        { required: true, message: '邮箱不能为空' },
        { pattern: '^[\\w-\\.]+@([\\w-]+\\.)+[\\w-]{2,4}$', message: '邮箱格式不正确' }
      ],
      description: '用于登录和找回密码'
    },
    {
      id: 'field_003',
      name: 'password',
      label: '密码',
      type: 'text',
      placeholder: '请输入密码',
      rules: [
        { required: true, message: '密码不能为空' },
        { minLength: 6, maxLength: 16, message: '密码长度需在 6-16 个字符之间' }
      ],
      description: '登录密码'
    },
    {
      id: 'field_004',
      name: 'age',
      label: '年龄',
      type: 'number',
      placeholder: '请输入年龄',
      defaultValue: 18,
      rules: [
        { min: 1, max: 120, message: '年龄必须在 1-120 之间' }
      ],
      description: '用户年龄'
    },
    {
      id: 'field_005',
      name: 'gender',
      label: '性别',
      type: 'radio',
      options: [
        { value: 'male', label: '男' },
        { value: 'female', label: '女' },
        { value: 'other', label: '其他' }
      ],
      defaultValue: 'male',
      description: '用户性别'
    },
    {
      id: 'field_006',
      name: 'interests',
      label: '兴趣爱好',
      type: 'checkbox',
      options: [
        { value: 'music', label: '音乐' },
        { value: 'sports', label: '运动' },
        { value: 'reading', label: '阅读' },
        { value: 'travel', label: '旅行' }
      ],
      description: '用户兴趣爱好'
    },
    {
      id: 'field_007',
      name: 'region',
      label: '所在地区',
      type: 'select',
      options: [
        { value: 'beijing', label: '北京' },
        { value: 'shanghai', label: '上海' },
        { value: 'guangzhou', label: '广州' },
        { value: 'shenzhen', label: '深圳' },
        { value: 'hangzhou', label: '杭州' }
      ],
      description: '用户所在城市'
    },
    {
      id: 'field_008',
      name: 'description',
      label: '个人简介',
      type: 'textarea',
      placeholder: '请输入个人简介',
      rules: [
        { maxLength: 500, message: '个人简介不能超过 500 个字符' }
      ],
      description: '用户自我介绍'
    },
    {
      id: 'field_009',
      name: 'agreeTerms',
      label: '同意服务条款',
      type: 'checkbox',
      defaultValue: false,
      rules: [
        { required: true, message: '必须同意服务条款' }
      ],
      description: '是否同意服务条款'
    },
    {
      id: 'field_010',
      name: 'newsletter',
      label: '订阅新闻',
      type: 'checkbox',
      defaultValue: true,
      description: '是否订阅新闻邮件'
    }
  ],
  metadata: {
    createdBy: 'admin',
    createdAt: '2024-01-01T00:00:00Z',
    category: 'user-registration'
  }
};

export const v2Schema: FormSchema = {
  version: '2.0.0',
  name: '用户注册表单',
  description: 'v2 版本的用户注册表单，包含更多字段和改进',
  fields: [
    {
      id: 'field_001',
      name: 'username',
      label: '用户名',
      type: 'text',
      placeholder: '请输入用户名',
      rules: [
        { required: true, message: '用户名不能为空' },
        { minLength: 3, maxLength: 30, message: '用户名长度需在 3-30 个字符之间' },
        { pattern: '^[a-zA-Z0-9_]+$', message: '用户名只能包含字母、数字和下划线' }
      ],
      description: '用户唯一标识符'
    },
    {
      id: 'field_002',
      name: 'email',
      label: '电子邮箱',
      type: 'text',
      placeholder: '请输入邮箱地址',
      rules: [
        { required: true, message: '邮箱不能为空' },
        { pattern: '^[\\w-\\.]+@([\\w-]+\\.)+[\\w-]{2,4}$', message: '邮箱格式不正确' }
      ],
      description: '用于登录和找回密码'
    },
    {
      id: 'field_003',
      name: 'password',
      label: '设置密码',
      type: 'text',
      placeholder: '请输入密码',
      rules: [
        { required: true, message: '密码不能为空' },
        { minLength: 8, maxLength: 20, message: '密码长度需在 8-20 个字符之间' },
        { validator: 'complexity', message: '密码必须包含大小写字母和数字' }
      ],
      description: '登录密码'
    },
    {
      id: 'field_004',
      name: 'confirmPassword',
      label: '确认密码',
      type: 'text',
      placeholder: '请再次输入密码',
      rules: [
        { required: true, message: '请确认密码' },
        { validator: 'match', message: '两次输入的密码不一致' }
      ],
      description: '确认密码'
    },
    {
      id: 'field_005',
      name: 'phone',
      label: '手机号码',
      type: 'text',
      placeholder: '请输入手机号码',
      rules: [
        { required: true, message: '手机号码不能为空' },
        { pattern: '^1[3-9]\\d{9}$', message: '手机号码格式不正确' }
      ],
      description: '用于接收验证码和通知'
    },
    {
      id: 'field_006',
      name: 'birthdate',
      label: '出生日期',
      type: 'date',
      placeholder: '请选择出生日期',
      description: '用户出生日期'
    },
    {
      id: 'field_007',
      name: 'gender',
      label: '性别',
      type: 'select',
      options: [
        { value: 'male', label: '男' },
        { value: 'female', label: '女' },
        { value: 'prefer_not_say', label: '不愿透露' }
      ],
      defaultValue: 'prefer_not_say',
      description: '用户性别'
    },
    {
      id: 'field_008',
      name: 'interests',
      label: '兴趣爱好',
      type: 'multiselect',
      options: [
        { value: 'music', label: '音乐' },
        { value: 'sports', label: '运动' },
        { value: 'reading', label: '阅读' },
        { value: 'travel', label: '旅行' },
        { value: 'gaming', label: '游戏' },
        { value: 'cooking', label: '烹饪' }
      ],
      description: '用户兴趣爱好'
    },
    {
      id: 'field_009',
      name: 'region',
      label: '所在地区',
      type: 'select',
      options: [
        { value: 'beijing', label: '北京' },
        { value: 'shanghai', label: '上海' },
        { value: 'guangzhou', label: '广州' },
        { value: 'shenzhen', label: '深圳' },
        { value: 'hangzhou', label: '杭州' },
        { value: 'chengdu', label: '成都' },
        { value: 'wuhan', label: '武汉' }
      ],
      description: '用户所在城市'
    },
    {
      id: 'field_010',
      name: 'bio',
      label: '个人简介',
      type: 'textarea',
      placeholder: '请输入个人简介，让大家认识你',
      defaultValue: '',
      rules: [
        { maxLength: 1000, message: '个人简介不能超过 1000 个字符' }
      ],
      description: '用户自我介绍'
    },
    {
      id: 'field_011',
      name: 'agreeTerms',
      label: '我已阅读并同意',
      type: 'checkbox',
      defaultValue: false,
      rules: [
        { required: true, message: '必须同意服务条款' }
      ],
      description: '是否同意服务条款和隐私政策'
    },
    {
      id: 'field_012',
      name: 'marketingConsent',
      label: '接收营销信息',
      type: 'checkbox',
      defaultValue: false,
      description: '是否同意接收营销推广信息'
    },
    {
      id: 'field_013',
      name: 'subscriptionLevel',
      label: '订阅级别',
      type: 'radio',
      options: [
        { value: 'free', label: '免费版' },
        { value: 'basic', label: '基础版 ($9.99/月)' },
        { value: 'premium', label: '高级版 ($29.99/月)' }
      ],
      defaultValue: 'free',
      description: '用户订阅级别'
    }
  ],
  metadata: {
    createdBy: 'admin',
    updatedAt: '2024-06-01T00:00:00Z',
    category: 'user-registration-v2',
    features: ['phone-verification', 'password-confirmation']
  }
};

export const v1Draft: DraftData = {
  id: 'draft_001',
  schemaVersion: '1.0.0',
  createdAt: '2024-03-15T10:30:00Z',
  updatedAt: '2024-03-16T14:45:00Z',
  data: {
    username: 'zhangsan123',
    email: 'zhangsan@example.com',
    password: '123456',
    age: 25,
    gender: 'male',
    interests: ['music', 'sports', 'reading'],
    region: 'beijing',
    description: '大家好，我是张三，热爱编程和技术分享。目前从事前端开发工作，主要技术栈是 React 和 TypeScript。',
    agreeTerms: true,
    newsletter: true
  }
};

export const initialMigrationConfig = {
  version: '1.0.0',
  createdBy: 'system',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  fieldMappings: [],
  migrationRules: []
};
