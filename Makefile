.PHONY: all serve hero
all: .cache/trace .cache/world .cache/live renders
renders:
	mkdir -p renders
.cache/live: sculpt.mjs bake.mjs
	mkdir -p .cache
	node bake.mjs --live
.cache/trace: native/main.mm native/lens.h
	mkdir -p .cache
	clang++ -std=c++20 -mmacosx-version-min=26.0 -O3 -Wall -fobjc-arc -framework Metal -framework Foundation -framework ImageIO -framework CoreGraphics $< -o $@
.cache/world: sculpt.mjs bake.mjs
	mkdir -p .cache
	node bake.mjs
serve: all
	node server.mjs
hero: all
	.cache/trace 3840 2560 192 renders/Vesper.png
