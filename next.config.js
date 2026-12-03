/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // @/ 指向项目根
  webpack: (config) => {
    config.resolve.alias['@'] = process.cwd();
    return config;
  },

  // node:sqlite 是 Node 内置实验模块，不能被打包器处理
  experimental: {
    serverComponentsExternalPackages: ['node:sqlite'],
  },
};

module.exports = nextConfig;
