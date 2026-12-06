import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const atendimentoPageSource = readFileSync("src/app/admin/whatsapp/atendimento/page.tsx", "utf8");
const adminLeadsPageSource = readFileSync("src/app/admin/leads/page.tsx", "utf8");
const adminWhatsappConsoleSource = readFileSync("src/components/connectyhub-os/admin-whatsapp-atendimento-console.tsx", "utf8");
const adminWhatsappAgentsConsoleSource = readFileSync("src/components/connectyhub-os/admin-whatsapp-agents-console.tsx", "utf8");
const adminWhatsappCampaignsConsoleSource = readFileSync("src/components/connectyhub-os/admin-whatsapp-campaigns-console.tsx", "utf8");
const clientWhatsappAutomationStudioSource = readFileSync("src/components/connectyhub-os/client-whatsapp-automation-studio.tsx", "utf8");
const connectyShellSource = readFileSync("src/components/connectyhub-os/connecty-shell.tsx", "utf8");
const whatsappConsoleSource = readFileSync("src/components/connectyhub-os/whatsapp-console.tsx", "utf8");
const channelOperationsSource = readFileSync("src/lib/whatsapp/channel-operations.ts", "utf8");
const leadConsoleSource = readFileSync("src/components/connectyhub-os/leads-crm-console.tsx", "utf8");
const leadsCrmSource = readFileSync("src/lib/client-os/leads-crm.ts", "utf8");
const panelScopeSource = readFileSync("src/lib/whatsapp/conversation-panel-scope.ts", "utf8");
const replyRouteSource = readFileSync("src/app/api/dashboard/conversations/reply/route.ts", "utf8");
const handoffRouteSource = readFileSync("src/app/api/dashboard/conversations/handoff/route.ts", "utf8");

describe("Admin internal WhatsApp workspace scope", () => {
  it("loads only the platform internal WhatsApp organization in the internal attendance screen", () => {
    expect(atendimentoPageSource).toContain('scope: "platform_internal"');
    expect(panelScopeSource).toContain('platformWhatsappOrganizationSlug = "connectyhub-platform-whatsapp"');
    expect(leadsCrmSource).toContain('scope === "platform_internal"');
    expect(leadsCrmSource).toContain('.eq("slug", platformWhatsappOrganizationSlug)');
  });

  it("protects internal manual actions from conversations outside the internal organization", () => {
    expect(adminWhatsappConsoleSource).toContain('conversationPanelScope="platform_internal"');
    expect(leadConsoleSource).toContain("panelScope: conversationPanelScope");
    expect(replyRouteSource).toContain("parseConversationPanelScope(body?.panelScope)");
    expect(replyRouteSource).toContain("ensureConversationPanelScope");
    expect(handoffRouteSource).toContain("parseConversationPanelScope(body?.panelScope)");
    expect(handoffRouteSource).toContain("ensureConversationPanelScope");
    expect(panelScopeSource).toContain("Esta conversa nao pertence ao WhatsApp Interno da ConnectyHub.");
  });

  it("redirects legacy /admin/leads only for platform admins to the unified attendance screen", () => {
    expect(adminLeadsPageSource).toContain('redirect("/admin/whatsapp/atendimento")');
    expect(adminLeadsPageSource).toContain("isPlatformAdmin");
  });

  it("keeps WhatsApp groups and campaigns out of agent panels", () => {
    expect(adminWhatsappConsoleSource).not.toContain('"automations"');
    expect(adminWhatsappConsoleSource).not.toContain("Grupos e campanhas");
    expect(adminWhatsappConsoleSource).not.toContain("<AdminWhatsappCampaignsConsole workspace={campaignWorkspace} />");
    expect(adminWhatsappConsoleSource).not.toContain('initialTab="multichannel"');
    expect(adminWhatsappCampaignsConsoleSource).toContain("ClientWhatsappAutomationStudio");
    expect(adminWhatsappCampaignsConsoleSource).toContain('channelEndpoint="/api/admin/whatsapp/internal/channels"');
    expect(adminWhatsappCampaignsConsoleSource).toContain('entityIdKey="sectorId"');
    expect(clientWhatsappAutomationStudioSource).toContain('channelEndpoint = "/api/dashboard/whatsapp/channels"');
    expect(clientWhatsappAutomationStudioSource).toContain("[entityIdKey]: companyId");
    expect(connectyShellSource).not.toContain('href: "/admin/whatsapp/campanhas"');
    expect(connectyShellSource).not.toContain('label: "Campanhas WhatsApp"');
    expect(adminWhatsappAgentsConsoleSource).toContain("adminWhatsappConsoleVariant");
    expect(whatsappConsoleSource).not.toContain('id: "multichannel", label: "Grupos e campanhas"');
    expect(whatsappConsoleSource).not.toContain('activeWhatsappTab === "multichannel"');
    expect(whatsappConsoleSource).not.toContain('hiddenTabs: ["multichannel"]');
    expect(whatsappConsoleSource).not.toContain("WhatsappChannelOperationsPanel");
    expect(whatsappConsoleSource).not.toContain('InfoTile label="Grupos"');
    expect(whatsappConsoleSource).not.toContain('PromptCheck label="Grupos WhatsApp"');
    expect(whatsappConsoleSource).toContain('channels: "/api/admin/whatsapp/internal/channels"');
    expect(channelOperationsSource).toContain("listPlatformProductCampaignItems");
    expect(channelOperationsSource).toContain('.from("platform_products")');
  });
});
