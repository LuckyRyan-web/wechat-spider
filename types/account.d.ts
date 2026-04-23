export interface AccountManifestAccount {
    fakeid: string;
    nickname?: string;
    round_head_img?: string;
}

export interface AccountManifest {
    version: string;
    usefor: 'wechat-article-exporter';
    accounts: AccountManifestAccount[];
}
