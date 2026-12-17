// Starter content. Runs only when the levels table is empty. Admin can edit/extend everything from /admin.
const crypto = require('crypto');
const sha = (s) => crypto.createHash('sha256').update(s.trim()).digest('hex');

module.exports = function seed(db) {
  if (db.prepare('SELECT COUNT(*) c FROM levels').get().c > 0) return;

  const L = db.prepare('INSERT INTO levels (num,title,summary) VALUES (?,?,?)');
  const M = db.prepare('INSERT INTO modules (level_id,platform,kind,title,body,points,position) VALUES (?,?,?,?,?,?,?)');
  const C = db.prepare('INSERT INTO challenges (level_id,platform,title,description,flag_hash,hint,points,weekly) VALUES (?,?,?,?,?,?,?,?)');
  const Q = db.prepare('INSERT INTO quizzes (level_id,kind,title,points_each) VALUES (?,?,?,?)');
  const QQ = db.prepare('INSERT INTO questions (quiz_id,prompt,options,answer,explain) VALUES (?,?,?,?,?)');

  const lv = (n, t, s) => Number(L.run(n, t, s).lastInsertRowid);

  // ---------- LEVEL 0 : Orientation ----------
  const l0 = lv(0, 'Orientation: Rules, Law and Mindset', 'Read this first. Authorization is the line between a professional and a criminal.');
  M.run(l0, 'both', 'lesson', 'The Golden Rule: Only Hack What You Own or Are Authorized To Test', `
# The Golden Rule
Red teaming is **authorized, scoped, adversary simulation**. Without written permission, the same actions are a crime in almost every country.

## Rules of Engagement (ROE)
- **Scope**: which systems, IPs, apps are allowed
- **Time window**: when testing may happen
- **Methods**: what is forbidden (DoS, social engineering, physical)
- **Contacts**: who to call if something breaks
- **Data handling**: what to do if you see real personal data

## In Nighters Cyber Academy
- Practice ONLY in the Practice Lab, on the hosted vulnerable targets and your own VMs/phone.
- Never point tools at school, employer, neighbours, banks, or random websites.
- Report real vulnerabilities you find responsibly (responsible disclosure).

## Career paths
Penetration Tester, Red Team Operator, Bug Bounty Hunter, SOC Analyst, Malware Analyst, Cloud Security Engineer. All need **legal** practice.
`, 20, 1);
  M.run(l0, 'both', 'lesson', 'How a Real Attack Is Structured (Kill Chain / MITRE ATT&CK)', `
# Attack phases
1. **Reconnaissance** - collect information (OSINT, DNS, public records)
2. **Scanning & Enumeration** - find hosts, ports, services, versions
3. **Initial Access** - exploit a weakness or misconfiguration
4. **Privilege Escalation** - become admin/root
5. **Lateral Movement** - reach other systems
6. **Persistence & Objectives** - show business impact
7. **Reporting** - the most valuable part. A finding nobody understands fixes nothing.

Study the free **MITRE ATT&CK** matrix (attack.mitre.org) - every technique you learn here maps to it.
`, 20, 2);
  const q0 = Number(Q.run(l0, 'quiz', 'Level 0 Quiz: Ethics and Basics', 10).lastInsertRowid);
  QQ.run(q0, 'What makes a penetration test legal?', JSON.stringify(['It is for learning', 'Written authorization and defined scope', 'The target has no antivirus', 'You do not steal data']), 1, 'Authorization in writing is the only thing that makes testing legal.');
  QQ.run(q0, 'Which phase usually comes first?', JSON.stringify(['Privilege escalation', 'Persistence', 'Reconnaissance', 'Reporting']), 2, 'You always gather information first.');
  QQ.run(q0, 'You find real customer data on a system you are testing. You should...', JSON.stringify(['Download it as proof', 'Post it online', 'Stop, minimise access, report it per the ROE', 'Sell it']), 2, 'Handle it according to the rules of engagement and report it.');
  C.run(l0, 'both', 'Warm-up: The Oath', 'Complete the oath: "I will only hack what I am ___ to test." Flag format: NCA{word}', sha('NCA{authorized}'), 'It is the key word of Lesson 1.', 25, 0);

  // ---------- LEVEL 1 : Setup ----------
  const l1 = lv(1, 'Build Your Lab (Phone and Laptop)', 'Step-by-step setup. Pick your path - phone with Termux, laptop with virtual machines, or both.');
  M.run(l1, 'phone', 'guide', 'Termux Setup: Your Pocket Hacking Terminal (Android)', `
# Install Termux (Android)
> Install from **F-Droid** (f-droid.org) or the official GitHub releases. The Play Store version is outdated and broken.

## Step 1 - Update everything
\`\`\`
pkg update && pkg upgrade -y
\`\`\`
## Step 2 - Allow storage access
\`\`\`
termux-setup-storage
\`\`\`
## Step 3 - Core tools
\`\`\`
pkg install -y git python nmap curl wget openssh netcat-openbsd whois dnsutils
\`\`\`
## Step 4 - More ethical-hacking tools
\`\`\`
pkg install -y hydra sqlmap
pip install requests beautifulsoup4
\`\`\`
(If a package is missing, run \`pkg search name\` or add the extra repo: \`pkg install tur-repo\`.)

## Step 5 - Verify
\`\`\`
nmap --version
python --version
\`\`\`

## Tips
- Use **Hacker's Keyboard** for Ctrl, Tab, arrows.
- Keep the phone charged and acquire a wakelock (pull the notification down in Termux).
- Without root you can still do: recon, port scanning, web testing, scripting, SSH, CTFs and cloud labs.
`, 30, 1);
  M.run(l1, 'pc', 'guide', 'Laptop Setup Part 1: Install VirtualBox or VMware', `
# Why a virtual machine?
A VM is a computer inside your computer. If you break it, you delete it and start again. Your real files stay safe.

## Minimum laptop
- 8 GB RAM (16 GB better) - 4 CPU cores - 60 GB free disk - virtualization enabled in BIOS

## Step 1 - Enable virtualization
Restart, enter BIOS (F2 / Del / F10), enable **Intel VT-x** or **AMD-V / SVM**.

## Step 2 - Download a hypervisor (pick one, both are free)
- **VMware Workstation Pro** (free for personal use) from vmware.com / broadcom.com
- **VirtualBox** from virtualbox.org

## Step 3 - Install
Run the installer, accept defaults, restart if asked.
`, 30, 2);
  M.run(l1, 'pc', 'guide', 'Laptop Setup Part 2: Kali Linux VM and a Target VM', `
# Kali Linux (your attack machine)
1. Go to **kali.org/get-kali** and choose **Virtual Machines** - download the VMware or VirtualBox image (no installation needed).
2. Extract the archive (7-Zip).
3. VMware: *File > Open* the .vmx file. VirtualBox: double-click the .vbox file.
4. Give it 4 GB RAM and 2-4 CPUs (Settings).
5. Start it. Default login is **kali / kali**. Change the password straight away: \`passwd\`

## Network setup (important and safe)
Create a **Host-only** or **NAT Network** so your lab machines can talk to each other but not attack the real internet.

## A target (your victim machine)
Download deliberately vulnerable machines: **Metasploitable 2**, **DVWA**, **OWASP Juice Shop**, **VulnHub** images. Put them on the same private network as Kali.

## Verify
\`\`\`
ip a
ping <target-ip>
nmap -sV <target-ip>
\`\`\`
Only scan machines inside your own lab.
`, 40, 3);
  M.run(l1, 'both', 'lesson', 'Linux Command Line Survival Kit', `
# Must-know commands
\`\`\`
pwd            # where am I
ls -la         # list files incl. hidden
cd /path       # move
cat file       # read file
grep -ri word . # search text
find / -name "*.conf" 2>/dev/null
chmod +x file  # make executable
whoami ; id    # who am I
ip a           # network info
\`\`\`
Practice them in the Terminal Lab on this site, then in your own Termux/Kali.
`, 20, 4);
  C.run(l1, 'both', 'Decode the Message', 'You intercepted this base64 string in a lab: TkNBe2xpbnV4X2lzX2Zvcl9ldmVyeW9uZX0=  - decode it and submit the flag.', sha('NCA{linux_is_for_everyone}'), 'In a terminal: echo STRING | base64 -d', 40, 0);
  const q1 = Number(Q.run(l1, 'quiz', 'Level 1 Quiz: Lab Setup', 10).lastInsertRowid);
  QQ.run(q1, 'Why use a VM for hacking practice?', JSON.stringify(['It is faster', 'It isolates and can be reset safely', 'It hides you from the law', 'It is required by Kali']), 1, 'Isolation and snapshots.');
  QQ.run(q1, 'Which source is recommended for installing Termux?', JSON.stringify(['Random APK site', 'F-Droid', 'Telegram', 'Play Store']), 1, 'The Play Store build is outdated.');
  QQ.run(q1, 'Default credentials of the Kali VM image are...', JSON.stringify(['root / toor', 'admin / admin', 'kali / kali', 'user / password']), 2, 'Change them immediately.');

  // ---------- LEVEL 2 : Recon ----------
  const l2 = lv(2, 'Reconnaissance and Scanning', 'Learn to see a target the way an attacker does - passively and actively.');
  M.run(l2, 'both', 'lesson', 'OSINT: Passive Reconnaissance', `
# Passive recon = no direct contact with the target
- **whois** domain.com - owner, registrar, dates
- **dig / nslookup** - DNS records (A, MX, TXT, NS)
- **Certificate transparency** (crt.sh) - discovers subdomains
- **Search engines**: Google dorks, GitHub code search for leaked keys
- **Wayback Machine** - old versions of sites
- **Shodan / Censys** - internet-exposed devices

\`\`\`
whois example.com
dig example.com ANY +short
dig MX example.com
\`\`\`
Work only with data that is public, and only on the scope you are allowed.
`, 25, 1);
  M.run(l2, 'phone', 'lesson', 'Nmap on Termux (Phone Path)', `
# Port scanning from your phone
\`\`\`
nmap -sn 192.168.1.0/24          # who is alive on YOUR network
nmap -sV -T4 TARGET              # service versions
nmap -p- TARGET                  # all 65535 ports
nmap -A TARGET                   # OS + scripts + traceroute
\`\`\`
**Only scan hosts you own or the Nighters Practice Lab targets.**
Save results: \`nmap -sV TARGET -oN scan.txt\`
`, 30, 2);
  M.run(l2, 'pc', 'lesson', 'Nmap and Enumeration on Kali (Laptop Path)', `
# Full enumeration workflow
\`\`\`
sudo nmap -sS -sV -O -p- --min-rate 2000 TARGET -oA full
nmap --script vuln TARGET
gobuster dir -u http://TARGET -w /usr/share/wordlists/dirb/common.txt
nikto -h http://TARGET
enum4linux -a TARGET
\`\`\`
Then read every result. Enumeration wins more boxes than exploits do.
Tools: **nmap, gobuster, nikto, enum4linux, wireshark, burpsuite**.
`, 40, 3);
  M.run(l2, 'both', 'scenario', 'Scenario: The Forgotten Dev Server', `
# Real-life scenario
**Client**: A small online shop. They hired you to test their public site \`shop.example\` (hypothetical).
1. Passive recon finds the subdomain **dev.shop.example** from certificate logs.
2. A scan shows port **8080** open with a default admin page.
3. The login still uses default credentials.

**Lessons**
- Forgotten assets are the #1 real-world entry point.
- Report: asset inventory, default credentials, network segmentation.
**Question for you**: what 3 fixes would you recommend? Discuss with a friend in Chat.
`, 30, 4);
  C.run(l2, 'both', 'Which Port?', 'A server runs the secure web service (the one browsers use for https). What default TCP port number is it? Flag: NCA{port_NUMBER}', sha('NCA{port_443}'), 'HTTP is 80. Its encrypted sibling is...', 30, 0);
  const q2 = Number(Q.run(l2, 'quiz', 'Level 2 Quiz: Recon', 10).lastInsertRowid);
  QQ.run(q2, 'nmap -sV does what?', JSON.stringify(['Pings only', 'Detects service versions', 'Cracks passwords', 'Sniffs traffic']), 1, '-sV probes open ports to determine version info.');
  QQ.run(q2, 'Which is PASSIVE recon?', JSON.stringify(['Port scanning', 'Brute-forcing login', 'Looking up whois and certificate logs', 'Running nikto']), 2, 'No packets are sent to the target itself.');
  QQ.run(q2, 'Default port of SSH?', JSON.stringify(['21', '22', '23', '25']), 1, 'SSH = 22.');

  // ---------- LEVEL 3 : Web ----------
  const l3 = lv(3, 'Web Application Hacking', 'OWASP Top 10 hands-on: injection, XSS, broken access control and more.');
  M.run(l3, 'both', 'lesson', 'OWASP Top 10 Explained Simply', `
# The big ones
1. **Broken Access Control** - changing /user/5 to /user/6 and seeing someone else's data (IDOR)
2. **Cryptographic Failures** - weak or no encryption
3. **Injection** - SQLi, command injection: user input treated as code
4. **Insecure Design**
5. **Security Misconfiguration** - defaults, debug on, open buckets
6. **Vulnerable Components**
7. **Authentication Failures** - weak passwords, no rate limit
8. **Integrity Failures**
9. **Logging Failures**
10. **SSRF**

Practice each one on **OWASP Juice Shop**, **DVWA** or the Nighters hosted labs.
`, 30, 1);
  M.run(l3, 'both', 'lesson', 'SQL Injection: How It Works and How To Fix It', `
# Concept
A site builds a query by gluing text together:
\`\`\`
SELECT * FROM users WHERE name = '<INPUT>' AND pass = '<INPUT>'
\`\`\`
If the input is not handled safely, input can change the meaning of the query.

# Defence (what you write in your report)
- **Parameterised queries / prepared statements**
- Least-privilege DB accounts
- Input validation and a WAF as extra layers

# Practice
Use **DVWA** (Low security) or the lab links in Practice Lab. Tool for labs: **sqlmap** (only on authorised targets).
`, 40, 2);
  M.run(l3, 'phone', 'lesson', 'Web Testing From Your Phone', `
# With Termux
\`\`\`
curl -i https://TARGET/               # headers
curl -s https://TARGET/robots.txt
python -m http.server 8000            # host your own lab pages
sqlmap -u "http://LAB/page?id=1" --batch   # lab only
\`\`\`
Use the browser's *view-source* and developer tools. Chrome on Android supports remote debugging from a PC.
`, 30, 3);
  M.run(l3, 'pc', 'lesson', 'Burp Suite Basics (Laptop Path)', `
# Setup
1. Kali has **Burp Suite Community** preinstalled.
2. Open Burp > Proxy > Open Browser (it is preconfigured).
3. Browse your lab app, watch requests in **HTTP history**.
4. Send a request to **Repeater** and modify parameters.
5. Use **Intruder** (Community is rate-limited) for small tests.

Always test only your lab targets.
`, 40, 4);
  C.run(l3, 'both', 'Cookie Monster', 'A lab site stores your role in a cookie: role=dXNlcg== . Decode it, then what does the cookie say? Submit as NCA{value}.', sha('NCA{user}'), 'Base64 again.', 40, 0);
  C.run(l3, 'both', 'Weekly: Secure the Query', 'Which technique is the PROPER fix for SQL injection? One word, plus "s": NCA{parameterized_queries}', sha('NCA{parameterized_queries}'), 'Prepared statements.', 60, 1);
  const q3 = Number(Q.run(l3, 'quiz', 'Level 3 Quiz: Web', 10).lastInsertRowid);
  QQ.run(q3, 'IDOR means...', JSON.stringify(['Insecure Direct Object Reference', 'Internal DNS Over Routing', 'Injected Data On Request', 'None']), 0, 'Changing an ID to access another user\'s object.');
  QQ.run(q3, 'Best SQLi defence?', JSON.stringify(['Hide the error page', 'Prepared statements', 'Block the word SELECT', 'Use longer URLs']), 1, 'Never build queries by string concatenation.');

  // ---------- LEVEL 4 : Network / Privesc ----------
  const l4 = lv(4, 'Exploitation, Privilege Escalation and Post-Exploitation', 'From a foothold to full compromise - in a lab, with a report.');
  M.run(l4, 'pc', 'lesson', 'Metasploit Framework Workflow', `
# Workflow
\`\`\`
msfconsole
search <service/CVE>
use <module>
show options
set RHOSTS <lab-target>
run
\`\`\`
Use it against **Metasploitable 2** in your isolated network. Learn *why* an exploit works, not only how to run it.
`, 40, 1);
  M.run(l4, 'both', 'lesson', 'Linux Privilege Escalation Checklist', `
# Look for
- \`sudo -l\` - what can this user run as root?
- SUID files: \`find / -perm -4000 2>/dev/null\`
- Writable cron jobs / scripts
- Passwords in config files and shell history
- Kernel version vs known CVEs
- Capabilities and misconfigured services

Resource: **GTFOBins** (gtfobins.github.io), **LinPEAS** (run on your own lab box).
`, 40, 2);
  M.run(l4, 'both', 'scenario', 'Scenario: From Intern Laptop to Domain Admin (Simulated)', `
# Red team storyline (lab)
1. Phishing simulation (with permission!) gets a click from a junior employee.
2. Attacker lands on a workstation, finds a saved password in a script.
3. Password reuse gives access to a file server.
4. A service account with excessive rights leads to domain compromise.

**Blue team lessons**: MFA, password managers, least privilege, EDR, network segmentation, user training.
Write your own 1-page report: Summary, Impact, Steps, Fix.
`, 40, 3);
  C.run(l4, 'both', 'Root Reasoning', 'Which Linux command lists what you may run with sudo? Flag: NCA{command with spaces replaced by underscore}', sha('NCA{sudo_-l}'), 'sudo ... and one dash-letter.', 50, 0);

  // ---------- LEVEL INFINITY teaser ----------
  const l5 = lv(5, 'Level Infinity: Fresh Intel (Updated Constantly)', 'New tools, new CVEs, new techniques. Added by admins as the world changes. There is no last level.');
  M.run(l5, 'both', 'lesson', 'How To Keep Learning Forever', `
# Habits of top operators
- Follow **CISA KEV**, **exploit-db**, **The Hacker News**, **HackerOne hacktivity**
- Rebuild one CVE per week in your lab
- Write notes and a public blog (no private data)
- Play CTFs and join bug-bounty programs legally
- Teach others - chat with friends in the Academy

New modules appear in this level as admins upload them.
`, 20, 1);

  // ---------- Labs ----------
  const LB = db.prepare('INSERT INTO labs (level_id,title,url,description,difficulty) VALUES (?,?,?,?,?)');
  LB.run(l3, 'OWASP Juice Shop (example)', 'https://juice-shop.herokuapp.com', 'Public intentionally-vulnerable shop. Replace with your own hosted copy from the Admin panel.', 'easy');
  LB.run(l3, 'Your Vulnerable Site #1', 'https://example.com', 'Admin: replace this entry with your hosted vulnerable app URL.', 'medium');

  // ---------- Weekly + monthly assessments (windows set to wide defaults; admin edits) ----------
  const now = new Date();
  const in7 = new Date(now.getTime() + 7 * 864e5).toISOString();
  const in30 = new Date(now.getTime() + 30 * 864e5).toISOString();
  const wk = Number(db.prepare("INSERT INTO quizzes (level_id,kind,title,starts_at,ends_at,points_each) VALUES (NULL,'weekly',?,?,?,15)").run('Weekly Assessment #1', now.toISOString(), in7).lastInsertRowid);
  QQ.run(wk, 'Which tool maps open ports and services?', JSON.stringify(['nmap', 'cat', 'chmod', 'ls']), 0, '');
  QQ.run(wk, 'What does ROE stand for?', JSON.stringify(['Rules of Engagement', 'Root of Exploit', 'Risk of Entry', 'Read Only Execute']), 0, '');
  QQ.run(wk, 'Is scanning a stranger\'s website without permission legal?', JSON.stringify(['Yes if you are curious', 'Yes if you do not break it', 'No, you need authorization', 'Only on weekends']), 2, '');
  const mo = Number(db.prepare("INSERT INTO quizzes (level_id,kind,title,starts_at,ends_at,points_each) VALUES (NULL,'monthly',?,?,?,20)").run('Monthly Assessment: ' + now.toLocaleString('en', { month: 'long' }), now.toISOString(), in30).lastInsertRowid);
  QQ.run(mo, 'Best way to prevent SQL injection?', JSON.stringify(['Prepared statements', 'Longer passwords', 'Hide the login page', 'Use HTTP']), 0, '');
  QQ.run(mo, 'Which command lists SUID files?', JSON.stringify(['find / -perm -4000 2>/dev/null', 'ls -z', 'cat /etc/suid', 'ping -s']), 0, '');
  QQ.run(mo, 'Which VM network keeps attacks inside your lab?', JSON.stringify(['Bridged to public Wi-Fi', 'Host-only / isolated NAT network', 'Direct internet', 'None']), 1, '');

  db.prepare("INSERT INTO announcements (title,body) VALUES (?,?)").run('Welcome to Nighters Cyber Academy', 'Check in daily to build your streak. New content drops in Level Infinity regularly. Hack ethically!');
};
