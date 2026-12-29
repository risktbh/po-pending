package dialogue

import (
	"strings"
	"testing"
)

func TestChatContext(t *testing.T) {
	docs := []Document{{Number: "PR-1001", Title: "Laptop karyawan baru", Status: "Submitted", Deadline: 5}, {Number: "PR-1002", Title: "Kertas A4", Status: "Pending Approval"}, {Number: "PR-1003", Title: "Mesin produksi", Status: "Approved", Order: "PO-1003", ETA: 4}, {Number: "PR-1004", Title: "Spare part mesin", Status: "RFQ"}}
	lookup := func(s string) []Document { return MatchDocuments(s, docs) }
	chat := Chat{Availability: "AVAILABLE"}
	send := func(msg, want string) {
		t.Helper()
		got := chat.Reply(msg, lookup)
		if !strings.Contains(got, want) {
			t.Errorf("%q => %q, expected %q", msg, got, want)
		}
		chat.History = append([]Turn{{got, false}, {msg, true}}, chat.History...)
	}
	send("Pak, udah makan blm?", "makan")
	send("belum nih", "Jangan lupa")
	send("gmn approval leptop?", "PR-1001")
	send("sudah, supplier kasih diskon 4%", "potongan 4%")
	send("belum pak", "revisi tertulis")
	send("kapan sampainya?", "hari ke-5")
	send("PR1002?", "Approval Center")
	send("status PR-9876", "belum saya temukan")
	send("mesin gimana?", "atau")
	send("PO 1003", "hari ke-4")
	send("makasih", "Sama-sama")
	send("makasih", "senang hati")
	chat.Availability = "IN_MEETING"
	send("sudah makan?", "rapat")
	send("PR-1001", "PR-1001")
	chat.Availability = "OFFLINE"
	send("halo", "besok")
	chat = Chat{Code: 9}
	send("bisa turun 5%?", "Harga belum berubah")
	chat = Chat{Code: 5}
	send("Dim, gue grogi mau presentasi besok", "latihan")
	send("Takut tiba-tiba lupa mau ngomong apa. Ada tips?", "kata kunci")
	send("halo", "nyangkut")
	send("pagi", "Yo")
	send("kapan sampai?", "barang yang mana")
}
