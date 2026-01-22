
const { BskyAgent } = require('@atproto/api');

async function main() {
    // Use the public PDS which usually allows read-only access to public data without auth
    const agent = new BskyAgent({ service: 'https://public.api.bsky.app' });

    try {
        console.log('Fetching feeds for did:plc:z72i7hdynmk6r22z27h6tvur (Bluesky Team)...');
        const res = await agent.app.bsky.feed.getActorFeeds({
            actor: 'did:plc:z72i7hdynmk6r22z27h6tvur',
            limit: 50
        });

        console.log('Feeds found:');
        res.data.feeds.forEach(f => {
            console.log(`- Name: ${f.displayName}`);
            console.log(`  URI:  ${f.uri}`);
            console.log(`  Desc: ${f.description ? f.description.replace(/\n/g, ' ') : ''}`);
            console.log('---');
        });
    } catch (e) {
        console.error('Error fetching actor feeds:', e);
    }
}

main();
