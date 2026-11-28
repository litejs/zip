
require("@litejs/cli/test.js")
require("@litejs/cli/snapshot.js")

describe("zip", function() {
	var zlib = require("zlib")
	var createZip = require("..").createZip

	test("test uncompressed", function(assert, mock) {
		mock.swap(global, "CompressionStream", null)

		createZip(["file-a.txt", "õöü.txt"].map(dummyFile))
		.then(function(zip) {
			assert.matchSnapshot("test/snap/uncompressed.zip", zip)
			//console.log("A", require("fs").readFileSync("test/snap/uncompressed.zip.snap", "hex"))
			//console.log("B", Buffer.from(zip).toString("hex"))
			assert.end()
		})
	})

	test("test compressed", typeof CompressionStream !== "undefined" && typeof Response !== "undefined" && function(assert, mock) {
		mock.swap(Date, "now", mock.fn(1514900760000))
		var files = ["ä.txt", "õ", "ö.txt"].map(dummyFile)
		files[0].time = null
		files[1].time = Date.UTC(2001,1,22,1,2,4)
		createZip(files, function(err, zip) {
			assert.matchSnapshot("test/snap/compressed.zip", zip)
			assert.end()
		})
	})

	// Older zlib is producing different binary
	test("test zlib", parseInt(process.versions.node) >= 20 && function(assert, mock) {
		mock.swap(Date, "now", mock.fn(1514900760000))
		var files = [
			"abcdefghijklmnopqrstuvõäöü4€!@#$.txt",
			"\n",
			"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.txt",
		].map(dummyFile)
		files[0].time = null
		files[1].time = Date.UTC(2001,1,22,1,2,4)
		var zip = createZip(files, {
			comment: "Some comment for a file",
			deflate: zlib.deflateRawSync,
		})
		assert.matchSnapshot("test/snap/sync.zip", zip)
		assert.end()
	})

	test("explicit epoch", function(assert) {
		createZip([
			{ name: "pre-epoch.txt", content: "x", time: Date.UTC(1965, 0, 1) },
			{ name: "epoch.txt", content: "x", time: 0 },
			null,
			{ name: "old.txt", content: "x", time: Date.UTC(1975, 0, 1) },
			{ name: "future.txt", content: "x", time: Date.UTC(2044, 0, 1) },
			{ name: "past DOS ceiling.txt", content: "x", time: Date.UTC(2108, 0, 1) },
		])
		.then(function(zip) {
			assert.matchSnapshot("test/snap/epoch.zip", zip)
			assert.end()
		}, assert.end)
	})

	test("create as strict module code without node globals", typeof globalThis !== "undefined" && function(assert) {
		var vm = require("vm")
		, ctx = {}
		, files = ["a.txt", "õ.txt"].map(dummyFile)
		vm.runInNewContext("(function(){\"use strict\";" + require("fs").readFileSync(require.resolve("../zip.js"), "utf8") + "\n})()", ctx)
		assert.equal(
			Buffer.from(ctx.createZip(files, { deflate: zlib.deflateRawSync })).toString("hex"),
			Buffer.from(createZip(files, { deflate: zlib.deflateRawSync })).toString("hex")
		)
		assert.end()
	})

	function dummyFile(name, i) {
		return { name: name, content: "File: " + name + "\nContent: äõöüSome stuff".repeat(i+1), time: 1514900750001 }
	}
})
