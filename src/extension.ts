// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { Octokit } from '@octokit/rest';
import { graphql } from '@octokit/graphql';


// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

	// Use the console to output diagnostic information (console.log) and errors (console.error)
	// This line of code will only be executed once when your extension is activated
	console.log('vsScrum extension is now active!');

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const disposable = vscode.commands.registerCommand('vsscrum.helloWorld', () => {
		// The code you place here will be executed every time your command is executed
		// Display a message box to the user
		vscode.window.showInformationMessage('Hello World from vsscrum!');
	});
	// 註冊開啟主視窗的指令
	let disposable1 = vscode.commands.registerCommand('vsscrum.openDashboard', async () => {

		try {
			// 1. 呼叫 VS Code 內建的 GitHub 登入 API
			// scopes 是你要請求的權限：'repo' (讀寫儲存庫與 Issue), 'project' (讀寫專案看板)
			// createIfNone: true 代表如果還沒登入，就跳出 VS Code 的登入提示
			const session = await vscode.authentication.getSession('github', ['repo', 'project'], { createIfNone: true });

			if (!session) {
				vscode.window.showErrorMessage('無法取得 GitHub 授權！');
				return;
			}
			vscode.window.showInformationMessage(`✅ 登入成功！歡迎, ${session.account.label}`);

			// 初始化 Octokit 並帶入 Token
            const octokit = new Octokit({
                auth: session.accessToken
            });

            // 測試呼叫 GitHub API：取得登入者的基本資料
            vscode.window.showInformationMessage('正在抓取 GitHub 資料...');
            const { data: user } = await octokit.rest.users.getAuthenticated();


			vscode.window.showInformationMessage('正在透過 GraphQL 抓取 Projects V2...');

			// 建立帶有身份驗證的 GraphQL 客戶端
			const graphqlWithAuth = graphql.defaults({
				headers: {
					authorization: `token ${session.accessToken}`,
				},
			});

			// 執行 GraphQL 查詢
			try {
				const { viewer } = await graphqlWithAuth<any>(`
				query {
					viewer {
						projectsV2(first: 5, orderBy: {field: UPDATED_AT, direction: DESC}) {
							nodes {
								id
								title
								url
								shortDescription
							}
						}
					}
				}
			`);

				console.log('抓取到的 Projects V2:', viewer.projectsV2.nodes);
				const projects = viewer.projectsV2.nodes;

				const panel = vscode.window.createWebviewPanel(
					'githubProjectsDashboard',
					'GitHub Projects',
					vscode.ViewColumn.One,
					{
						enableScripts: true,
						retainContextWhenHidden: true,
						// 限制 Webview 只能讀取特定資料夾 (安全性考量)
						localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'webview-ui', 'build')]
					}
				);

				// 注意這裡：傳入 panel.webview 和 context.extensionUri
				panel.webview.html = getWebviewContent(panel.webview, context.extensionUri);

				// 傳送訊息給 React Webview
				// 這裡我們傳遞一個物件，包含 command (用來辨識指令) 和 username (資料)
				panel.webview.postMessage({ 
					command: 'setUserData', 
					username: user.login 
				});

			} catch (error) {
				console.error('GraphQL 錯誤:', error);
			}
		} catch (error) {
			console.error('GitHub API Error:', error);
			vscode.window.showErrorMessage('執行時發生錯誤，請查看 Debug Console');
		}
	});


	context.subscriptions.push(disposable);
	context.subscriptions.push(disposable1);

	// 建立一個側邊欄的 TreeDataProvider (用來放置一個按鈕或列表)
	// 這裡我們先簡單放一個按鈕來觸發 Webview
	vscode.window.registerTreeDataProvider('vsscrum-menu', {
		getChildren: () => [new vscode.TreeItem("開啟專案儀表板", vscode.TreeItemCollapsibleState.None)],
		getTreeItem: (item) => {
			item.command = {
				command: 'vsscrum.openDashboard',
				title: 'Open Dashboard'
			};
			return item;
		}
	});
}

// 主視窗前端程式碼
// 動態接收資料並產生 HTML
function getWebviewContent(webview: vscode.Webview, extensionUri: vscode.Uri) {
	// 取得 React 打包後的檔案本機路徑，並轉換為 Webview 專用 URI
	const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'webview-ui', 'build', 'assets', 'index.js'));
	const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, 'webview-ui', 'build', 'assets', 'index.css'));

	// 建立一個 nonce 增加安全性
	const nonce = getNonce();

	return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>GitHub Projects Dashboard</title>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
    <link rel="stylesheet" href="${styleUri}">
</head>
<body>
    <div id="root"></div>
    <script type="module" nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

// 產生隨機字串的輔助函式 (用於 CSP nonce)
function getNonce() {
	let text = '';
	const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
	for (let i = 0; i < 32; i++) {
		text += possible.charAt(Math.floor(Math.random() * possible.length));
	}
	return text;
}

// This method is called when your extension is deactivated
export function deactivate() { }
