<script>
  // The same map as a plain list: every category with its posts and topics.
  // Choosing an item updates the panel exactly like choosing it on the map.
  let { graph, openedId = null, selectedId = null, currentId = null, onOpenDomain = () => {}, onPick = () => {} } = $props();

  const itemsOf = (ids) => ids.map((id) => graph.byId.get(id)).filter(Boolean);

  function linkedPostCount(postId) {
    const documents = new Set();
    for (const link of graph.linksOf.get(postId) ?? []) {
      if (link.relation !== "linked") continue;
      const other = link.source === postId ? link.target : link.source;
      if (other !== postId && graph.byId.get(other)?.kind === "post") documents.add(other);
    }
    return documents.size;
  }
</script>

<div class="km-outline kg3-outline">
  {#each graph.domains as domain (domain.id)}
    {@const posts = itemsOf(domain.posts)}
    {@const topics = itemsOf(domain.topics)}
    <section class="kg3-outline-collection" aria-label={domain.label}>
      <header class="kg3-outline-heading">
        <h3><button type="button" class="km-outline-item kg3-outline-field" aria-pressed={openedId === domain.id} onclick={() => onOpenDomain(domain.id)}>
          <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 5.5h5.8l1.7 2h7.5v7.8a1.2 1.2 0 0 1-1.2 1.2H3.7a1.2 1.2 0 0 1-1.2-1.2Z" /></svg>{domain.label}</button></h3>
        <span class="kg3-outline-total">글 <b>{posts.length}</b>편</span>
      </header>
      {#if topics.length > 0}
        <div class="kg3-outline-topics">
          <span aria-hidden="true">주제</span>
          <ul class="km-chips" aria-label="{domain.label}의 주제">
            {#each topics as topic (topic.id)}
              <li><button type="button" class="km-chip kg3-chip" data-kind="topic" aria-pressed={selectedId === topic.id} onclick={() => onPick(topic.id, domain.id)}><span aria-hidden="true">#</span>{topic.label}</button></li>
            {/each}
          </ul>
        </div>
      {/if}
      <div class="kg3-outline-columns" aria-hidden="true">
        <span>글 제목</span><span>발행일</span><span title="이 글에서 연결하거나 이 글로 연결한 글을 한 번씩 셉니다">본문 연결</span><span>원문</span>
      </div>
      <ul class="kg3-outline-documents" aria-label="{domain.label}의 글">
        {#each posts as post (post.id)}
          {@const linked = linkedPostCount(post.id)}
          <li class="kg3-outline-post">
            <button type="button" class="km-outline-item" data-kind="post" aria-pressed={selectedId === post.id} onclick={() => onPick(post.id, domain.id)}>
              {#if currentId === post.id}<span class="kg3-glyph" data-kind="current" title="읽고 있는 글" aria-hidden="true"></span>{/if}{post.title}
            </button>
            <span class="kg3-outline-date"><span class="km-sr">발행일 </span><time datetime={post.date}>{post.date}</time></span>
            <span class="kg3-outline-count" title="본문 링크로 이어진 글 {linked}편"><span class="kg3-outline-count-label">본문 연결 </span><b>{linked}</b>편</span>
            <a class="kg3-outline-link" href={post.url} aria-label="{post.title} 원문 열기" aria-current={currentId === post.id ? "page" : undefined}>원문 <span aria-hidden="true">→</span></a>
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>
