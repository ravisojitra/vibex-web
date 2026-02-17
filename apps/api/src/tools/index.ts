import { npmInstallTool } from './npm-install.tool';
import { readFileTool } from './read-file.tool';
import { editFileTool } from './edit-file.tool';
import { createFile } from './create-file.tool';
import { deleteFileTool } from './delete-file.tool';
import { grepSearchTool } from './grep-search.tool';
import { globSearchTool } from './glob-search.tool';
import { listDirTool } from './list-dir.tool';
import { codebaseSearchTool } from './codebase-search.tool';
import { webSearchTool } from './web-search.tool';
import { curlTool } from './curl.tool';
import { todoWriteTool } from './todo-write.tool';
import { askEnvironmentalVariablesTool } from './ask-environmental-variables.tool';
import { generateImageTool } from './generate-image.tool';
import { generateVideoTool } from './generate-video.tool';
import { useBackendAgentTool } from './use-backend-agent.tool';
import { requestFulfilledTool } from './request-fulfilled.tool';
import { askUserTool } from './ask-user.tool';
import { executeTerminalCommandTool } from './terminal_command.tool';
import { createMultipleFiles } from './create-multiple-files.tool';
import { getDesignSystemTool } from './get-design-system.tool';
import { scrapeWebsiteDesignTool } from './scrape-website-design.tool';
import { generatePRDTool } from './generate-prd.tool';
import { bashTool } from './bash.tool';
import { updateMemoryTool } from './memory.tool';
import { useSearchAgentTool } from './use-search-agent.tool';
import { configureIntegrationTool } from './configure-integration.tool';
import { requestSetupIntegrationTool } from './request-setup-integration.tool';

// Supabase tools
import {
    connectSupabaseTool,
    applyMigrationTool,
    getDatabaseSchemaTool,
    deployEdgeFunctionTool,
} from './supabase';

export const tools = {
    bash: bashTool,
    npm_install: npmInstallTool,
    read_file: readFileTool,
    edit_file: editFileTool,
    create_file: createFile,
    create_multiple_files: createMultipleFiles,
    delete_file: deleteFileTool,
    grep_search: grepSearchTool,
    glob_search: globSearchTool,
    codebase_search: codebaseSearchTool,
    web_search: webSearchTool,
    curl: curlTool,
    todo_write: todoWriteTool,
    ask_environmental_variables: askEnvironmentalVariablesTool,
    generate_image: generateImageTool,
    generate_video: generateVideoTool,
    list_dir: listDirTool,
    use_backend_agent: useBackendAgentTool,
    request_fulfilled: requestFulfilledTool,
    ask_user: askUserTool,
    execute_terminal_command: executeTerminalCommandTool,
    get_design_system: getDesignSystemTool,
    // Design system tools
    scrape_website_design: scrapeWebsiteDesignTool,
    generate_prd: generatePRDTool,

    // Supabase tools
    connect_supabase: connectSupabaseTool,
    apply_migration: applyMigrationTool,
    get_database_schema: getDatabaseSchemaTool,
    deploy_edge_function: deployEdgeFunctionTool,

    // Memory tools
    update_memory: updateMemoryTool,

    // Search agent
    use_search_agent: useSearchAgentTool,

    // Integration tools
    configure_integration: configureIntegrationTool,
    request_setup_integration: requestSetupIntegrationTool,
};