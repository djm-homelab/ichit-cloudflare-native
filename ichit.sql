-- phpMyAdmin SQL Dump
-- version 4.2.12deb2+deb8u2
-- http://www.phpmyadmin.net
--
-- Host: localhost
-- Generation Time: Jan 20, 2017 at 01:40 PM
-- Server version: 5.5.53-0+deb8u1
-- PHP Version: 5.6.29-0+deb8u1

SET FOREIGN_KEY_CHECKS=0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8 */;

--
-- Database: `ichit`
--
CREATE DATABASE IF NOT EXISTS `ichit` DEFAULT CHARACTER SET latin1 COLLATE latin1_swedish_ci;
USE `ichit`;

-- --------------------------------------------------------

--
-- Table structure for table `category`
--

DROP TABLE IF EXISTS `category`;
CREATE TABLE IF NOT EXISTS `category` (
`cat_id` int(3) NOT NULL,
  `cat_name` varchar(32) NOT NULL,
  `default_price` decimal(5,2) NOT NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=latin1;

--
-- Truncate table before insert `category`
--

TRUNCATE TABLE `category`;
-- --------------------------------------------------------

--
-- Table structure for table `event_types`
--

DROP TABLE IF EXISTS `event_types`;
CREATE TABLE IF NOT EXISTS `event_types` (
  `event_type` int(11) NOT NULL,
  `event_description` varchar(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- Truncate table before insert `event_types`
--

TRUNCATE TABLE `event_types`;
--
-- Dumping data for table `event_types`
--

INSERT INTO `event_types` (`event_type`, `event_description`) VALUES
(100, 'Create Member'),
(101, 'Modify Member'),
(102, 'Delete Member'),
(200, 'Create product'),
(201, 'Modify product'),
(202, 'Delete product'),
(300, 'Create category'),
(301, 'Modify category'),
(302, 'Delete category'),
(400, 'Change stock - Member purchase'),
(401, 'Write off stock'),
(402, 'Add Stock - routine restocking'),
(403, 'Adjust stock up after count'),
(404, 'Adjust stock down after count'),
(500, 'Record member payment'),
(501, 'Record cash sale'),
(502, 'Record sale from shout'),
(600, 'Add Fortnightly Subs'),
(601, 'Add other amount to bill'),
(602, 'Money Over the Bar'),
(700, 'Generate Bills'),
(701, 'Member Balance Snapshot'),
(800, 'Unchit Product');

-- --------------------------------------------------------

--
-- Table structure for table `item`
--

DROP TABLE IF EXISTS `item`;
CREATE TABLE IF NOT EXISTS `item` (
`prod_id` int(3) NOT NULL,
  `name` varchar(32) NOT NULL,
  `category` int(3) NOT NULL,
  `active` tinyint(1) NOT NULL,
  `price` decimal(5,2) NOT NULL,
  `stock` int(11) NOT NULL DEFAULT '0',
  `stocktaken` tinyint(1) NOT NULL DEFAULT '1'
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=latin1;

--
-- RELATIONS FOR TABLE `item`:
--   `category`
--       `category` -> `cat_id`
--

--
-- Truncate table before insert `item`
--

TRUNCATE TABLE `item`;
-- --------------------------------------------------------

--
-- Table structure for table `journal`
--

DROP TABLE IF EXISTS `journal`;
CREATE TABLE IF NOT EXISTS `journal` (
`event_id` int(11) NOT NULL,
  `timestamp` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `event_type` int(11) NOT NULL,
  `member_id` int(11) DEFAULT NULL,
  `product_id` int(11) DEFAULT NULL,
  `comment` varchar(128) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- Truncate table before insert `journal`
--

TRUNCATE TABLE `journal`;
-- --------------------------------------------------------

--
-- Stand-in structure for view `journal_member`
--
DROP VIEW IF EXISTS `journal_member`;
CREATE TABLE IF NOT EXISTS `journal_member` (
`timestamp` timestamp
,`event_description` varchar(64)
,`comment` varchar(128)
,`member_id` int(11)
,`product_name` varchar(32)
);
-- --------------------------------------------------------

--
-- Stand-in structure for view `journal_product`
--
DROP VIEW IF EXISTS `journal_product`;
CREATE TABLE IF NOT EXISTS `journal_product` (
`timestamp` timestamp
,`event_description` varchar(64)
,`comment` varchar(128)
,`product_id` int(11)
,`member_name` varchar(66)
);
-- --------------------------------------------------------

--
-- Table structure for table `members`
--

DROP TABLE IF EXISTS `members`;
CREATE TABLE IF NOT EXISTS `members` (
`m_id` int(3) NOT NULL,
  `last_name` varchar(32) NOT NULL,
  `first_name` varchar(32) NOT NULL,
  `rank_id` int(3) DEFAULT NULL,
  `ara` tinyint(1) NOT NULL DEFAULT '1',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `balance` decimal(5,2) DEFAULT NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=latin1;

--
-- RELATIONS FOR TABLE `members`:
--   `rank_id`
--       `rank` -> `rank_id`
--

--
-- Truncate table before insert `members`
--

TRUNCATE TABLE `members`;
-- --------------------------------------------------------

--
-- Table structure for table `payment`
--

DROP TABLE IF EXISTS `payment`;
CREATE TABLE IF NOT EXISTS `payment` (
  `m_id` int(3) NOT NULL DEFAULT '0',
  `dtg` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `amount` decimal(5,2) NOT NULL,
  `method` varchar(10) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- RELATIONS FOR TABLE `payment`:
--   `m_id`
--       `members` -> `m_id`
--

--
-- Truncate table before insert `payment`
--

TRUNCATE TABLE `payment`;
-- --------------------------------------------------------

--
-- Table structure for table `purchase`
--

DROP TABLE IF EXISTS `purchase`;
CREATE TABLE IF NOT EXISTS `purchase` (
  `prod_id` int(3) NOT NULL,
  `m_id` int(3) NOT NULL,
  `dtg` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- RELATIONS FOR TABLE `purchase`:
--   `prod_id`
--       `item` -> `prod_id`
--   `m_id`
--       `members` -> `m_id`
--

--
-- Truncate table before insert `purchase`
--

TRUNCATE TABLE `purchase`;
-- --------------------------------------------------------

--
-- Table structure for table `rank`
--

DROP TABLE IF EXISTS `rank`;
CREATE TABLE IF NOT EXISTS `rank` (
`rank_id` int(3) NOT NULL,
  `rank_abbrev` varchar(8) NOT NULL,
  `rank_full` varchar(32) NOT NULL
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=latin1;

--
-- Truncate table before insert `rank`
--

TRUNCATE TABLE `rank`;
--
-- Dumping data for table `rank`
--

INSERT INTO `rank` (`rank_id`, `rank_abbrev`, `rank_full`) VALUES
(1, 'OTH', 'Other'),
(2, 'MUSN', 'Musician'),
(3, 'LCPL', 'Lance-Corporal'),
(4, 'CPL', 'Corporal'),
(5, 'SGT', 'Sergeant'),
(6, 'WO2', 'Warrant Officer Class 2'),
(7, 'WO1', 'Warrant Officer Class 1'),
(8, 'LT', 'Lieutenant'),
(9, 'CAPT', 'Captain'),
(10, 'MAJ', 'Major'),
(11, 'LTCOL', 'Lieutenant Colonel'),
(12, 'COL', 'Colonel'),
(13, 'BRIG', 'Brigadier');

-- --------------------------------------------------------

--
-- Table structure for table `restock`
--

DROP TABLE IF EXISTS `restock`;
CREATE TABLE IF NOT EXISTS `restock` (
  `prod_id` int(3) NOT NULL,
  `price` decimal(5,2) NOT NULL,
  `qty` int(3) NOT NULL,
  `dtg` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- RELATIONS FOR TABLE `restock`:
--   `prod_id`
--       `item` -> `prod_id`
--

--
-- Truncate table before insert `restock`
--

TRUNCATE TABLE `restock`;
-- --------------------------------------------------------

--
-- Table structure for table `settings`
--

DROP TABLE IF EXISTS `settings`;
CREATE TABLE IF NOT EXISTS `settings` (
  `title` varchar(32) NOT NULL,
  `value` decimal(5,2) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- Truncate table before insert `settings`
--

TRUNCATE TABLE `settings`;
--
-- Dumping data for table `settings`
--

INSERT INTO `settings` (`title`, `value`) VALUES
('member_green', 0.00),
('member_notice', 50.00),
('member_warning', 100.00),
('shout', 49.05),
('stock_green', 50.00),
('stock_notice', 13.00),
('stock_warning', 3.00),
('subs_amount', 5.00);

-- --------------------------------------------------------
-- --------------------------------------------------------

--
-- Table structure for table `settings`
--

DROP TABLE IF EXISTS `unit_name`;
CREATE TABLE IF NOT EXISTS `unit_name` (
    `name` varchar(32) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1;

--
-- Truncate table before insert `settings`
--

TRUNCATE TABLE `unit_name`;
--
-- Dumping data for table `settings`
--

INSERT INTO `unit_name` (`name`) VALUES
    ('1RAR Band');

-- --------------------------------------------------------

--
-- Structure for view `journal_member` exported as a table
--
DROP TABLE IF EXISTS `journal_member`;
CREATE TABLE IF NOT EXISTS `journal_member`(
    `timestamp` timestamp NOT NULL DEFAULT '0000-00-00 00:00:00',
    `event_description` varchar(64) COLLATE latin1_swedish_ci DEFAULT NULL,
    `comment` varchar(128) COLLATE latin1_swedish_ci DEFAULT NULL,
    `member_id` int(11) DEFAULT NULL,
    `product_name` varchar(32) COLLATE latin1_swedish_ci DEFAULT NULL
);

-- --------------------------------------------------------

--
-- Structure for view `journal_product` exported as a table
--
DROP TABLE IF EXISTS `journal_product`;
CREATE TABLE IF NOT EXISTS `journal_product`(
    `timestamp` timestamp NOT NULL DEFAULT '0000-00-00 00:00:00',
    `event_description` varchar(64) COLLATE latin1_swedish_ci DEFAULT NULL,
    `comment` varchar(128) COLLATE latin1_swedish_ci DEFAULT NULL,
    `product_id` int(11) DEFAULT NULL,
    `member_name` varchar(66) COLLATE latin1_swedish_ci DEFAULT NULL
);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `category`
--
ALTER TABLE `category`
 ADD PRIMARY KEY (`cat_id`);

--
-- Indexes for table `event_types`
--
ALTER TABLE `event_types`
 ADD UNIQUE KEY `event_type` (`event_type`);

--
-- Indexes for table `item`
--
ALTER TABLE `item`
 ADD PRIMARY KEY (`prod_id`), ADD UNIQUE KEY `name` (`name`), ADD KEY `category` (`category`);

--
-- Indexes for table `journal`
--
ALTER TABLE `journal`
 ADD PRIMARY KEY (`event_id`);

--
-- Indexes for table `members`
--
ALTER TABLE `members`
 ADD PRIMARY KEY (`m_id`), ADD UNIQUE KEY `last_name` (`last_name`,`first_name`), ADD KEY `rank_id` (`rank_id`);

--
-- Indexes for table `payment`
--
ALTER TABLE `payment`
 ADD PRIMARY KEY (`m_id`,`dtg`);

--
-- Indexes for table `purchase`
--
ALTER TABLE `purchase`
 ADD PRIMARY KEY (`prod_id`,`m_id`,`dtg`), ADD KEY `m_id` (`m_id`);

--
-- Indexes for table `rank`
--
ALTER TABLE `rank`
 ADD PRIMARY KEY (`rank_id`);

--
-- Indexes for table `restock`
--
ALTER TABLE `restock`
 ADD PRIMARY KEY (`prod_id`,`dtg`);

--
-- Indexes for table `settings`
--
ALTER TABLE `settings`
 ADD UNIQUE KEY `title` (`title`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `category`
--
ALTER TABLE `category`
MODIFY `cat_id` int(3) NOT NULL AUTO_INCREMENT,AUTO_INCREMENT=2;
--
-- AUTO_INCREMENT for table `item`
--
ALTER TABLE `item`
MODIFY `prod_id` int(3) NOT NULL AUTO_INCREMENT,AUTO_INCREMENT=2;
--
-- AUTO_INCREMENT for table `journal`
--
ALTER TABLE `journal`
MODIFY `event_id` int(11) NOT NULL AUTO_INCREMENT;
--
-- AUTO_INCREMENT for table `members`
--
ALTER TABLE `members`
MODIFY `m_id` int(3) NOT NULL AUTO_INCREMENT,AUTO_INCREMENT=2;
--
-- AUTO_INCREMENT for table `rank`
--
ALTER TABLE `rank`
MODIFY `rank_id` int(3) NOT NULL AUTO_INCREMENT,AUTO_INCREMENT=14;
--
-- Constraints for dumped tables
--

--
-- Constraints for table `item`
--
ALTER TABLE `item`
ADD CONSTRAINT `item_ibfk_1` FOREIGN KEY (`category`) REFERENCES `category` (`cat_id`) ON DELETE CASCADE;

--
-- Constraints for table `members`
--
ALTER TABLE `members`
ADD CONSTRAINT `members_ibfk_1` FOREIGN KEY (`rank_id`) REFERENCES `rank` (`rank_id`) ON DELETE CASCADE;

--
-- Constraints for table `payment`
--
ALTER TABLE `payment`
ADD CONSTRAINT `payment_ibfk_1` FOREIGN KEY (`m_id`) REFERENCES `members` (`m_id`) ON DELETE CASCADE;

--
-- Constraints for table `purchase`
--
ALTER TABLE `purchase`
ADD CONSTRAINT `purchase_ibfk_1` FOREIGN KEY (`prod_id`) REFERENCES `item` (`prod_id`) ON DELETE CASCADE,
ADD CONSTRAINT `purchase_ibfk_2` FOREIGN KEY (`m_id`) REFERENCES `members` (`m_id`) ON DELETE CASCADE;

--
-- Constraints for table `restock`
--
ALTER TABLE `restock`
ADD CONSTRAINT `restock_ibfk_1` FOREIGN KEY (`prod_id`) REFERENCES `item` (`prod_id`) ON DELETE CASCADE ON UPDATE CASCADE;
SET FOREIGN_KEY_CHECKS=1;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
