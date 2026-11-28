import {defineConfig} from '@playwright/test';
import {existsSync} from 'node:fs';
export default defineConfig({testDir:'./tests/ui',fullyParallel:false,workers:1,timeout:30000,use:{baseURL:'http://127.0.0.1:3000',headless:true,launchOptions:existsSync('/usr/bin/chromium')?{executablePath:'/usr/bin/chromium',args:['--no-sandbox']}:{}},webServer:{command:'npm start',url:'http://127.0.0.1:3000',reuseExistingServer:true},reporter:'list'});
