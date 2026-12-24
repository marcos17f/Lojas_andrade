import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// sem cache incremental: as páginas do painel são dinâmicas e os dados vêm sempre da API
export default defineCloudflareConfig({});
