import fs from 'node:fs';
import path from 'node:path';

import type { Tool } from '../contracts/types/index.ts';
import { DEPARTMENT_AGENT_DEFINITIONS, getDepartmentAgentDefinition } from './agent-definitions.ts';
import { DEPARTMENT_TOOLS, getAgentTools } from './department-tools.ts';
import type { DepartmentAgentDefinition } from './agent-types.ts';

const ACTION_TOOL_HINTS: Readonly<Record<string, readonly string[]>> = {
  'agent:plan': ['ceo_planner', 'delegation_dispatcher'],
  'agent:delegate': ['delegation_dispatcher'],
  'agent:write_code': ['repo_inspector', 'sandbox_file_writer', 'sandbox_test_runner'],
  'agent:test': ['sandbox_test_runner'],
  'agent:design': ['design_spec_writer', 'design_consistency_reviewer'],
  'agent:seo_analyze': ['seo_site_analyzer', 'seo_keyword_planner', 'seo_brief_writer'],
  'agent:draft_content': ['content_drafter', 'campaign_planner', 'platform_post_adapter'],
  'agent:support_draft': [
    'support_ticket_reader',
    'support_response_drafter',
    'support_escalator',
  ],
  'agent:analyze': ['metrics_reader', 'analytics_report_writer', 'anomaly_detector'],
  'agent:security_review': [
    'security_code_scanner',
    'security_config_reviewer',
    'vulnerability_triager',
  ],
  'agent:review': [
    'qa_acceptance_checker',
    'qa_output_reviewer',
    'qa_test_evidence_reviewer',
  ],
  'agent:research': [
    'research_source_reader',
    'research_synthesis_writer',
    'research_gap_analyzer',
  ],
  'agent:monitor': ['metrics_reader', 'anomaly_detector'],
};

export interface ToolSelectionRequest {
  agentId: string;
  action: string;
  requestedToolIds?: string[];
  requiredCapabilities?: string[];
}

export interface ToolVerification {
  tool_id: string;
  registered: boolean;
  enabled: boolean;
  input_schema_present: boolean;
  output_schema_present: boolean;
  available: boolean;
  reason: string | null;
}

export class ToolSelector {
  listTools(): Tool[] {
    return Array.from(DEPARTMENT_TOOLS.values()).map((tool) => ({
      id: tool.id,
      name: tool.name,
      description: tool.description,
      category: tool.category,
      input_schema_ref: tool.input_schema_ref,
      output_schema_ref: tool.output_schema_ref,
      permission_scope: tool.permission_scope,
      risk_level: tool.risk_level,
      enabled: tool.enabled,
      schema_version: tool.schema_version,
    }));
  }

  listAgentTools(agentId: string): Tool[] {
    const definition = getDepartmentAgentDefinition(agentId);
    if (!definition) return [];
    return getAgentTools(definition.id, definition.allowed_tool_ids);
  }

  selectForStep(request: ToolSelectionRequest):
    | {
        ok: true;
        tools: Tool[];
        rejected: Array<{ tool_id: string; reason: string }>;
      }
    | { ok: false; code: string; error: string } {
    const definition = getDepartmentAgentDefinition(request.agentId);
    if (!definition) {
      return {
        ok: false,
        code: 'UNKNOWN_AGENT',
        error: `Agent "${request.agentId}" is not registered.`,
      };
    }
    if (!definition.allowed_actions.includes(request.action)) {
      return {
        ok: false,
        code: 'ACTION_NOT_ALLOWED',
        error: `Agent "${definition.id}" may not perform action "${request.action}".`,
      };
    }

    const allowed = new Set(definition.allowed_tool_ids);
    const hints = ACTION_TOOL_HINTS[request.action] ?? definition.allowed_tool_ids;
    const requested =
      request.requestedToolIds && request.requestedToolIds.length > 0
        ? request.requestedToolIds
        : hints;
    const rejected: Array<{ tool_id: string; reason: string }> = [];
    const selected: Tool[] = [];

    for (const toolId of requested) {
      if (!allowed.has(toolId)) {
        rejected.push({ tool_id: toolId, reason: 'not_allowed_for_agent' });
        continue;
      }
      const tool = DEPARTMENT_TOOLS.get(toolId);
      if (!tool || !tool.enabled) {
        rejected.push({ tool_id: toolId, reason: 'not_registered_or_disabled' });
        continue;
      }
      selected.push({
        id: tool.id,
        name: tool.name,
        description: tool.description,
        category: tool.category,
        input_schema_ref: tool.input_schema_ref,
        output_schema_ref: tool.output_schema_ref,
        permission_scope: tool.permission_scope,
        risk_level: tool.risk_level,
        enabled: tool.enabled,
        schema_version: tool.schema_version,
      });
    }

    if (selected.length === 0) {
      return {
        ok: false,
        code: 'NO_PERMITTED_TOOLS',
        error: `No registered tools are permitted for agent "${definition.id}" and action "${request.action}".`,
      };
    }
    return { ok: true, tools: selected, rejected };
  }

  verifyTool(toolId: string): ToolVerification {
    const tool = DEPARTMENT_TOOLS.get(toolId);
    if (!tool) {
      return {
        tool_id: toolId,
        registered: false,
        enabled: false,
        input_schema_present: false,
        output_schema_present: false,
        available: false,
        reason: 'not_registered',
      };
    }
    const inputPresent = fs.existsSync(path.resolve(process.cwd(), tool.input_schema_ref));
    const outputPresent = fs.existsSync(path.resolve(process.cwd(), tool.output_schema_ref));
    return {
      tool_id: tool.id,
      registered: true,
      enabled: tool.enabled,
      input_schema_present: inputPresent,
      output_schema_present: outputPresent,
      available: tool.enabled && inputPresent && outputPresent,
      reason: !tool.enabled
        ? 'disabled'
        : !inputPresent || !outputPresent
          ? 'schema_missing'
          : null,
    };
  }

  verifyAll(): ToolVerification[] {
    return this.listTools().map((tool) => this.verifyTool(tool.id));
  }

  findAgentForAction(action: string): DepartmentAgentDefinition[] {
    return DEPARTMENT_AGENT_DEFINITIONS.filter((definition) =>
      definition.allowed_actions.includes(action),
    );
  }
}
