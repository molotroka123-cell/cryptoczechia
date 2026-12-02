<?xml version="1.0" encoding="UTF-8"?>
<!-- Renders the RSS feeds as a readable page when opened in a browser (feed readers ignore this). -->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:atom="http://www.w3.org/2005/Atom">
<xsl:output method="html" encoding="UTF-8" indent="yes"/>
<xsl:variable name="lang" select="substring(/rss/channel/language, 1, 2)"/>
<xsl:variable name="self" select="/rss/channel/atom:link[@rel='self']/@href"/>
<xsl:template match="/">
<html>
<xsl:attribute name="lang"><xsl:value-of select="$lang"/></xsl:attribute>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="robots" content="noindex"/>
<title>RSS · <xsl:value-of select="/rss/channel/title"/></title>
<style>
:root{color-scheme:light dark;--bg:#f5f7fb;--card:#fff;--ink:#0e1b2c;--ink2:#4a5a70;--line:#dfe5ee;--blue:#11457e;--red:#d7141a}
@media (prefers-color-scheme:dark){:root{--bg:#0b1220;--card:#121c2e;--ink:#eef3fa;--ink2:#a9b6c8;--line:#233149;--blue:#3b82f6}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
.wrap{max-width:760px;margin:0 auto;padding:24px 16px 48px}
.top{display:flex;align-items:center;gap:12px;margin-bottom:18px}
.flag{width:36px;height:36px;border-radius:8px;background:linear-gradient(180deg,#fff 50%,var(--red) 50%);position:relative;overflow:hidden;flex:none;box-shadow:0 0 0 1px var(--line)}
.flag:after{content:"";position:absolute;left:0;top:0;border-style:solid;border-width:18px 0 18px 18px;border-color:transparent transparent transparent var(--blue)}
.brand{font-weight:800;font-size:1.25rem}.brand span{color:var(--blue)}
.box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px;margin-bottom:22px}
.box h1{font-size:1.15rem;margin:0 0 6px}.box p{margin:0 0 12px;color:var(--ink2)}
.btns{display:flex;flex-wrap:wrap;gap:8px}
.btn{display:inline-block;padding:10px 14px;border-radius:10px;background:var(--blue);color:#fff;text-decoration:none;font-weight:700;font-size:.95rem}
.btn.alt{background:transparent;color:var(--ink);border:1px solid var(--line)}
code{display:block;margin-top:12px;padding:10px;border-radius:8px;background:var(--bg);border:1px solid var(--line);font-size:.85rem;word-break:break-all;color:var(--ink2)}
h2{font-size:1rem;text-transform:uppercase;letter-spacing:.08em;color:var(--ink2);margin:0 0 10px}
.item{display:block;padding:14px 0;border-bottom:1px solid var(--line);text-decoration:none;color:inherit}
.item b{display:block;font-size:1.05rem;color:var(--ink);margin-bottom:4px}
.item:hover b{text-decoration:underline;text-decoration-color:var(--red)}
.item small{color:var(--ink2)}.item p{margin:6px 0 0;color:var(--ink2);font-size:.95rem}
</style>
</head>
<body><div class="wrap">
<div class="top"><span class="flag"></span><a href="/" style="text-decoration:none;color:inherit"><span class="brand">Crypto<span>Czechia</span></span></a></div>
<div class="box">
<xsl:choose>
<xsl:when test="$lang='cs'"><h1>Tohle je RSS kanál</h1><p>Zkopírujte adresu do své čtečky novinek, nebo se přihlaste jedním klepnutím. Nové články vám pak budou chodit automaticky.</p></xsl:when>
<xsl:when test="$lang='ru'"><h1>Это RSS-лента</h1><p>Скопируйте адрес в приложение для чтения новостей или подпишитесь в одно касание — новые статьи будут приходить автоматически.</p></xsl:when>
<xsl:otherwise><h1>This is an RSS feed</h1><p>Copy the address into your news reader, or subscribe with one tap. New articles will then arrive automatically.</p></xsl:otherwise>
</xsl:choose>
<div class="btns">
<a class="btn"><xsl:attribute name="href">https://feedly.com/i/subscription/feed/<xsl:value-of select="$self"/></xsl:attribute>Feedly</a>
<a class="btn"><xsl:attribute name="href">https://www.inoreader.com/?add_feed=<xsl:value-of select="$self"/></xsl:attribute>Inoreader</a>
<a class="btn alt"><xsl:attribute name="href"><xsl:value-of select="/rss/channel/link"/></xsl:attribute>
<xsl:choose><xsl:when test="$lang='cs'">← Zpět na web</xsl:when><xsl:when test="$lang='ru'">← Назад на сайт</xsl:when><xsl:otherwise>← Back to the site</xsl:otherwise></xsl:choose></a>
</div>
<code><xsl:value-of select="$self"/></code>
</div>
<h2><xsl:choose><xsl:when test="$lang='cs'">Nejnovější články</xsl:when><xsl:when test="$lang='ru'">Последние статьи</xsl:when><xsl:otherwise>Latest articles</xsl:otherwise></xsl:choose></h2>
<xsl:for-each select="/rss/channel/item">
<a class="item"><xsl:attribute name="href"><xsl:value-of select="link"/></xsl:attribute>
<b><xsl:value-of select="title"/></b>
<small><xsl:value-of select="substring(pubDate, 1, 16)"/></small>
<p><xsl:value-of select="description"/></p>
</a>
</xsl:for-each>
</div></body></html>
</xsl:template>
</xsl:stylesheet>
