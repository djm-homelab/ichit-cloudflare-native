<script>
    var datestring = "<?php echo date("r"); ?>";
    var today = new Date(datestring);

    function startTime() {
        var date = today.getDate();
        var month = today.getMonth()+1;
        var year = today.getFullYear();
        var h = today.getHours();
        var m = today.getMinutes();
        var s = today.getSeconds();
        m = checkTime(m);
        s = checkTime(s);
        document.getElementById('date').innerHTML =
           "<h4 style='top: -20px; position: relative;'> Current System Time: <br>" +
           date + "/" + month + "/" + year+  " - " + h + ":" + m + ":" + s + "</h4>";

        today.setSeconds(today.getSeconds()+1);
    }
    function checkTime(i) {
        return (i<10) ? "0"+i : i;
        //if (i < 10) {i = "0" + i};  // add zero in front of numbers < 10
       // return i;
    }
</script>
</div>
    <div class='footer'>
         <div id='date'>
         </div>
    </div>
</body>
<script>startTime(); setInterval(startTime,1000);</script>
</html>