# Information Security and Data Protection Policy — ConnectyHub

**Status:** draft dated January 1, 2027. It takes effect only after approval by the company owner.
**Policy owner:** ConnectyHub company owner. **Data protection contact:** Magno, ConnectyHub company owner, connectyhub02@gmail.com.
**Review:** yearly, and after any serious incident.

This policy covers the platform, the server, backups, work computers, and every person or tool with access to customer data.

## 1. Network and server security
- Only the website ports (80 and 443) and the administration port (22) are open to the internet. Databases, queues and internal services accept no direct external connections.
- Server administration uses keys only, never passwords.
- Services run in isolation and, where possible, without administrator privileges.
- Website traffic is logged and abusive addresses are blocked.

## 2. Access control
- Each person receives only the access their role requires, through an individual account.
- Each customer company's data is separated by database rules. No table holding personal data may exist without these rules, including temporary copies.
- Administrative accounts use two-step verification wherever the service offers it.
- Access is removed on the day it is no longer needed. Access lists are reviewed every three months.

## 3. Data classification and encryption
| Class | Examples | Rule |
|---|---|---|
| Restricted | Passwords, keys, tokens, identity documents | Encrypted; never placed in chats, code or logs |
| Confidential | Buyer data, conversations, orders | Accessible only to the owning company and necessary support |
| Internal | Internal settings and reports | Team only |
| Public | Website and published catalogs | Unrestricted |

- All internet communication uses HTTPS.
- Integration tokens are encrypted with AES-256-GCM before storage.
- Any key exposed where it should not be is replaced.

## 4. Backups
- The database and configuration are backed up daily and kept for about seven days, with administrator-only access.
- Backups are encrypted (RSA 4096 with a per-file session key). The server holds only the public key; the private key is kept off the server by the person responsible.
- Temporary copies made during maintenance are kept unreachable from the internet and deleted once the maintenance is confirmed.

## 5. Vulnerabilities and updates
- Operating system security fixes are installed automatically; pending restarts are completed within 7 days.
- Platform libraries are checked weekly and before each release.
- Remediation deadlines: critical and exploitable from the internet, 48 hours; high, 7 days; medium, 30 days; low, next update.
- Exceptions are recorded with a reason and a resolution date.

## 6. Work computers
- Active and updated antivirus, an updated operating system, and a locked screen.
- Customer data is not kept on personal computers beyond what the task requires.

## 7. Incidents
1. **Report:** any suspicion goes immediately to the company owner and the data protection contact, through the published contact email.
2. **Contain:** the technical lead closes the access, replaces keys and preserves logs.
3. **Assess:** which data, how many people, for how long, and the level of risk.
4. **Notify:** affected partners and customers within 48 hours of confirmation. The Brazilian authority (ANPD) and data subjects within the legal deadline when there is relevant risk.
5. **Learn:** the event and its correction are documented within 10 days.

The company owner decides on external communication. The technical lead carries out containment. The data protection contact handles data subjects and authorities.

## 8. Personal data
- We collect only what is needed for the feature the customer enabled. We do not sell data.
- Data received from TikTok Shop is used only to operate the authorizing seller's shop: products, orders, shipping, returns and customer service.
- Requests for access, correction or deletion are answered within 15 days.
- When a seller disconnects or the contract ends, data received from TikTok Shop is deleted within 30 days, except what the law requires us to keep. Backups expire as described in section 4.
- Primary hosting is in the United States. Other providers that process data are assessed before use.
